// 이슈 하나와 거기 딸린 PR, 코멘트, 커밋을 읽고, 이슈를 만들고 고친다
import { keepPreviousData, queryOptions } from "@tanstack/react-query";

import { fetchRoleRuns } from "@/lib/github/board";
import { fetchBranchCommits } from "@/lib/github/branch";
import { api } from "@/lib/api-client";
import { fetchChanges, fetchTreeAt } from "@/lib/github/workspace";
import { REPOSITORY, getIssueBranch, getRunUrl } from "@/config/dashboard";
import {
  JOB_WAIT_INTERVAL_MS,
  LIVE_INTERVAL_MS,
  RELOAD_INTERVAL_MS,
} from "@/config/refresh-interval";
import { EngineLabel } from "@/config/engine";
import type { ChangedFile, IssueDetail, NewIssue, PersonComments } from "@/types/shared";
import type {
  Comment,
  Commit,
  CommitFile,
  Issue,
  IssueEvent,
  PullRequest,
  Repository,
} from "@/types/github";

interface IssueChange {
  issueNumber: number;
  title: string;
  body: string;
}

export const issueQueryKeys = {
  all: ["issue"] as const,
  detail: (issueNumber: number) => ["issue", issueNumber] as const,
  commitFiles: (sha: string) => ["commit-files", sha] as const,
  comment: (id: number) => ["comment", id] as const,
  jobUrl: (runId: number) => ["job-url", runId] as const,
  codeTree: (ref: string) => ["code-tree", ref] as const,
  changedFiles: (issueNumber: number, ref: string) =>
    ["issue-changed-files", issueNumber, ref] as const,
  personComments: (issueNumber: number, changedAt: string) =>
    ["person-comments", issueNumber, changedAt] as const,
};

function fetchComment(id: number): Promise<Comment> {
  return api.getLive<Comment>(`/issues/comments/${id}`);
}

async function fetchJobUrl(runId: number): Promise<string> {
  const list = await api.get<{ jobs: { html_url: string }[] }>(`/actions/runs/${runId}/jobs`);
  // 잡이 아직 없으면 실행 주소를 대신 준다
  return list.jobs[0]?.html_url ?? getRunUrl(runId);
}

export async function fetchComments(number: number): Promise<Comment[]> {
  const comments: Comment[] = [];
  let page = 1;
  while (true) {
    const part = await api.get<Comment[]>(`/issues/${number}/comments?per_page=100&page=${page}`);
    comments.push(...part);
    // 한 쪽에 100개씩 오므로, 다 차지 않은 쪽이 마지막이다
    if (part.length < 100) {
      return comments;
    }
    page += 1;
  }
}

async function fetchPersonComments(
  issueNumber: number,
  pullRequestNumber: number | null,
): Promise<PersonComments> {
  const [comments, pullRequestComments] = await Promise.all([
    fetchComments(issueNumber),
    pullRequestNumber === null ? [] : fetchComments(pullRequestNumber),
  ]);
  return { comments, pullRequestComments };
}

function fetchEvents(number: number): Promise<IssueEvent[]> {
  return api.get<IssueEvent[]>(`/issues/${number}/events?per_page=100`);
}

type IssueParts = Pick<IssueDetail, "issue" | "comments" | "issueEvents" | "runs">;
type PullRequestParts = Pick<
  IssueDetail,
  "pullRequest" | "pullRequestComments" | "pullRequestEvents" | "commits"
>;

async function fetchPullRequestParts(pullRequestNumber: number): Promise<PullRequestParts> {
  const [pullRequest, comments, events, commits] = await Promise.all([
    // PR 목록에는 mergeable 이 없어 PR 하나를 다시 읽는다
    api.get<PullRequest>(`/pulls/${pullRequestNumber}`),
    fetchComments(pullRequestNumber),
    fetchEvents(pullRequestNumber),
    // 병합된 뒤 브랜치를 비교하면 비거나 404 가 나지만 PR 의 커밋은 남는다
    api.get<Commit[]>(`/pulls/${pullRequestNumber}/commits?per_page=100`),
  ]);
  return { pullRequest, pullRequestComments: comments, pullRequestEvents: events, commits };
}

async function fetchIssueDetail(issueNumber: number): Promise<IssueDetail> {
  const owner = REPOSITORY.split("/")[0];
  const branch = getIssueBranch(issueNumber);
  const [issue, comments, issueEvents, pullRequests, runs, repository] = await Promise.all([
    api.get<Issue>(`/issues/${issueNumber}`),
    fetchComments(issueNumber),
    fetchEvents(issueNumber),
    api.get<PullRequest[]>(
      `/pulls?head=${owner}:${encodeURIComponent(branch)}&state=all&per_page=1`,
    ),
    fetchRoleRuns(),
    api.get<Repository>(""),
  ]);
  const issueParts: IssueParts = { issue, comments, issueEvents, runs };

  if (pullRequests.length === 0) {
    return {
      ...issueParts,
      pullRequest: null,
      pullRequestComments: [],
      pullRequestEvents: [],
      commits: await fetchBranchCommits(repository.default_branch, branch),
    };
  }
  const pullRequestParts = await fetchPullRequestParts(pullRequests[0].number);
  return { ...issueParts, ...pullRequestParts };
}

async function fetchCommitFiles(sha: string): Promise<CommitFile[]> {
  const commit = await api.get<{ files: CommitFile[] }>(`/commits/${encodeURIComponent(sha)}`);
  return commit.files;
}

export const CHANGED_FILES_MAX = 100;

async function fetchIssueChangedFiles(detail: IssueDetail): Promise<ChangedFile[]> {
  if (detail.pullRequest !== null) {
    return api.get<ChangedFile[]>(
      `/pulls/${detail.pullRequest.number}/files?per_page=${CHANGED_FILES_MAX}`,
    );
  }
  if (detail.commits.length === 0) {
    return [];
  }
  const files = await fetchChanges("HEAD", getIssueBranch(detail.issue.number));
  return files ?? [];
}

export function createIssue(newIssue: NewIssue): Promise<Issue> {
  return api.post<Issue>("/issues", { ...newIssue, labels: [EngineLabel.CLAUDE] });
}

export function updateIssue(change: IssueChange): Promise<Issue> {
  return api.patch<Issue>(`/issues/${change.issueNumber}`, {
    title: change.title,
    body: change.body,
  });
}

export function createComment(issueNumber: number, body: string): Promise<Comment> {
  return api.post<Comment>(`/issues/${issueNumber}/comments`, { body });
}

export function closeIssue(issueNumber: number): Promise<Issue> {
  return api.patch<Issue>(`/issues/${issueNumber}`, { state: "closed" });
}

export function jobUrlOptions(runId: number | null) {
  return queryOptions({
    queryKey: issueQueryKeys.jobUrl(runId ?? 0),
    queryFn: () => fetchJobUrl(runId ?? 0),
    enabled: runId !== null,
    refetchInterval: (query) => {
      const isJobMissing = runId !== null && query.state.data === getRunUrl(runId);
      return isJobMissing ? JOB_WAIT_INTERVAL_MS : false;
    },
  });
}

export function issueDetailOptions(issueNumber: number) {
  return queryOptions({
    queryKey: issueQueryKeys.detail(issueNumber),
    queryFn: () => fetchIssueDetail(issueNumber),
    refetchInterval: RELOAD_INTERVAL_MS,
    staleTime: RELOAD_INTERVAL_MS,
  });
}

export function commitFilesOptions(sha: string) {
  return queryOptions({
    queryKey: issueQueryKeys.commitFiles(sha),
    queryFn: () => fetchCommitFiles(sha),
    enabled: sha !== "",
    staleTime: Infinity,
  });
}

export function commentOptions(id: number | undefined, isEnabled: boolean) {
  return queryOptions({
    queryKey: issueQueryKeys.comment(id ?? 0),
    queryFn: () => fetchComment(id ?? 0),
    enabled: id !== undefined && isEnabled,
    refetchInterval: LIVE_INTERVAL_MS,
  });
}

export function codeTreeOptions(ref: string) {
  return queryOptions({
    queryKey: issueQueryKeys.codeTree(ref),
    queryFn: () => fetchTreeAt(ref),
    staleTime: ref === "HEAD" ? 0 : Infinity,
    enabled: ref !== "",
    // 앞 목록을 지우면 커밋 칸이 사라져, 방금 올린 수정을 비우는 일이 불리지 않는다
    placeholderData: keepPreviousData,
  });
}

export function issueChangedFilesOptions(detail: IssueDetail | null, ref: string) {
  return queryOptions({
    queryKey: issueQueryKeys.changedFiles(detail?.issue.number ?? 0, ref),
    queryFn: () => (detail === null ? [] : fetchIssueChangedFiles(detail)),
    staleTime: Infinity,
  });
}

export function personCommentsOptions(
  issueNumber: number,
  pullRequestNumber: number | null,
  changedAt: string,
) {
  return queryOptions({
    queryKey: issueQueryKeys.personComments(issueNumber, changedAt),
    queryFn: () => fetchPersonComments(issueNumber, pullRequestNumber),
    staleTime: Infinity,
  });
}
