import { keepPreviousData, queryOptions } from "@tanstack/react-query";

import { fetchRoleRuns } from "@/lib/github/board";
import { fetchBranchCommits } from "@/lib/github/branch";
import { api } from "@/lib/api-client";
import { fetchChanges, fetchTreeAt } from "@/lib/github/workspace";
import { REPOSITORY, getIssueBranch, getRunUrl } from "@/config/dashboard";
import { JOB_WAIT_INTERVAL_MS, LIVE_INTERVAL_MS, RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { EngineLabel } from "@/config/engine";
import type { ChangedFile } from "@/types/changed-file";
import type { CodeTree } from "@/types/code-tree";
import type { IssueChange } from "@/types/issue-change";
import type { IssueDetail } from "@/types/issue-detail";
import type { NewIssue } from "@/types/new-issue";
import type { PersonComments } from "@/types/person-comments";
import type { Comment } from "@/types/github/comment";
import type { Commit } from "@/types/github/commit";
import type { CommitDetail } from "@/types/github/commit-detail";
import type { CommitFile } from "@/types/github/commit-file";
import type { Issue } from "@/types/github/issue";
import type { IssueEvent } from "@/types/github/issue-event";
import type { PullRequest } from "@/types/github/pull-request";
import type { Repository } from "@/types/github/repository";

export const issueQueryKeys = {
  all: ["issue"] as const,
  detail: (issueNumber: number) => ["issue", issueNumber] as const,
  commitFiles: (sha: string) => ["commit-files", sha] as const,
  comment: (id: number) => ["comment", id] as const,
  jobUrl: (runId: number) => ["job-url", runId] as const,
  codeTree: (ref: string) => ["code-tree", ref] as const,
  changedFiles: (issueNumber: number, ref: string) => ["issue-changed-files", issueNumber, ref] as const,
  personComments: (issueNumber: number, changedAt: string) => ["person-comments", issueNumber, changedAt] as const,
};

function fetchComment(id: number): Promise<Comment> {
  return api.getLive<Comment>(`/issues/comments/${id}`);
}

async function fetchJobUrl(runId: number): Promise<string> {
  const list: { jobs: { html_url: string }[] } = await api.get(`/actions/runs/${runId}/jobs`);
  return list.jobs[0]?.html_url ?? getRunUrl(runId);
}

export async function fetchComments(number: number): Promise<Comment[]> {
  const comments: Comment[] = [];
  for (let page: number = 1; ; page++) {
    const part: Comment[] = await api.get<Comment[]>(`/issues/${number}/comments?per_page=100&page=${page}`);
    comments.push(...part);
    if (part.length < 100) {
      return comments;
    }
  }
}

async function fetchPersonComments(issueNumber: number, pullRequestNumber: number | null): Promise<PersonComments> {
  const [comments, pullRequestComments]: [Comment[], Comment[]] = await Promise.all([
    fetchComments(issueNumber),
    pullRequestNumber === null ? [] : fetchComments(pullRequestNumber),
  ]);
  return { comments: comments, pullRequestComments: pullRequestComments };
}

function fetchEvents(number: number): Promise<IssueEvent[]> {
  return api.get<IssueEvent[]>(`/issues/${number}/events?per_page=100`);
}

type IssueParts = Pick<IssueDetail, "issue" | "comments" | "issueEvents" | "runs">;
type PullRequestParts = Pick<IssueDetail, "pullRequest" | "pullRequestComments" | "pullRequestEvents" | "commits">;

async function fetchPullRequestParts(pullRequestNumber: number): Promise<PullRequestParts> {
  const [pullRequest, comments, events, commits] = await Promise.all([
    // PR 목록에는 mergeable 이 없어 PR 하나를 다시 읽는다
    api.get<PullRequest>(`/pulls/${pullRequestNumber}`),
    fetchComments(pullRequestNumber),
    fetchEvents(pullRequestNumber),
    // 병합된 뒤 브랜치를 비교하면 비거나 404 가 나지만 PR 의 커밋은 남는다
    api.get<Commit[]>(`/pulls/${pullRequestNumber}/commits?per_page=100`),
  ]);
  return { pullRequest: pullRequest, pullRequestComments: comments, pullRequestEvents: events, commits: commits };
}

async function fetchIssueDetail(issueNumber: number): Promise<IssueDetail> {
  const owner: string = REPOSITORY.split("/")[0];
  const branch: string = getIssueBranch(issueNumber);
  const [issue, comments, issueEvents, pullRequests, runs, repository] = await Promise.all([
    api.get<Issue>(`/issues/${issueNumber}`),
    fetchComments(issueNumber),
    fetchEvents(issueNumber),
    api.get<PullRequest[]>(`/pulls?head=${owner}:${encodeURIComponent(branch)}&state=all&per_page=1`),
    fetchRoleRuns(),
    api.get<Repository>(""),
  ]);
  const issueParts: IssueParts = { issue: issue, comments: comments, issueEvents: issueEvents, runs: runs };

  if (pullRequests.length === 0) {
    return {
      ...issueParts,
      pullRequest: null,
      pullRequestComments: [],
      pullRequestEvents: [],
      commits: await fetchBranchCommits(repository.default_branch, branch),
    };
  }
  return { ...issueParts, ...await fetchPullRequestParts(pullRequests[0].number) };
}

async function fetchCommitFiles(sha: string): Promise<readonly CommitFile[]> {
  const detail: CommitDetail = await api.get<CommitDetail>(`/commits/${encodeURIComponent(sha)}`);
  return detail.files;
}

export const CHANGED_FILES_MAX: number = 100;

async function fetchIssueChangedFiles(detail: IssueDetail): Promise<readonly ChangedFile[]> {
  if (detail.pullRequest !== null) {
    return api.get<ChangedFile[]>(`/pulls/${detail.pullRequest.number}/files?per_page=${CHANGED_FILES_MAX}`);
  }
  if (detail.commits.length === 0) {
    return [];
  }
  return await fetchChanges("HEAD", getIssueBranch(detail.issue.number)) ?? [];
}

const CLAUDE_LABEL: string = EngineLabel.CLAUDE;

export function createIssue(newIssue: NewIssue): Promise<Issue> {
  return api.post<Issue, NewIssue & { labels: string[] }>("/issues", { ...newIssue, labels: [CLAUDE_LABEL] });
}

export function updateIssue(change: IssueChange): Promise<Issue> {
  return api.patch<Issue, NewIssue>(`/issues/${change.issueNumber}`, { title: change.title, body: change.body });
}

export function createComment(issueNumber: number, body: string): Promise<Comment> {
  return api.post<Comment, { body: string }>(`/issues/${issueNumber}/comments`, { body: body });
}

export function closeIssue(issueNumber: number): Promise<Issue> {
  return api.patch<Issue, { state: string }>(`/issues/${issueNumber}`, { state: "closed" });
}

export function jobUrlOptions(runId: number | null) {
  return queryOptions({
    queryKey: issueQueryKeys.jobUrl(runId ?? 0),
    queryFn: (): Promise<string> => fetchJobUrl(runId ?? 0),
    enabled: runId !== null,
    refetchInterval: (query): number | false => {
      const isJobMissing: boolean = runId !== null && query.state.data === getRunUrl(runId);
      return isJobMissing ? JOB_WAIT_INTERVAL_MS : false;
    },
  });
}

export function issueDetailOptions(issueNumber: number) {
  return queryOptions({
    queryKey: issueQueryKeys.detail(issueNumber),
    queryFn: (): Promise<IssueDetail> => fetchIssueDetail(issueNumber),
    refetchInterval: RELOAD_INTERVAL_MS,
    staleTime: RELOAD_INTERVAL_MS,
  });
}

export function commitFilesOptions(sha: string) {
  return queryOptions({
    queryKey: issueQueryKeys.commitFiles(sha),
    queryFn: (): Promise<readonly CommitFile[]> => fetchCommitFiles(sha),
    enabled: sha !== "",
    staleTime: Infinity,
  });
}

export function commentOptions(id: number | undefined, isEnabled: boolean) {
  return queryOptions({
    queryKey: issueQueryKeys.comment(id ?? 0),
    queryFn: (): Promise<Comment> => fetchComment(id ?? 0),
    enabled: id !== undefined && isEnabled,
    refetchInterval: LIVE_INTERVAL_MS,
  });
}

export function codeTreeOptions(ref: string) {
  return queryOptions({
    queryKey: issueQueryKeys.codeTree(ref),
    queryFn: (): Promise<CodeTree> => fetchTreeAt(ref),
    staleTime: ref === "HEAD" ? 0 : Infinity,
    enabled: ref !== "",
    // 앞 목록을 지우면 커밋 칸이 사라져, 방금 올린 수정을 비우는 일이 불리지 않는다
    placeholderData: keepPreviousData,
  });
}

export function issueChangedFilesOptions(detail: IssueDetail | null, ref: string) {
  return queryOptions({
    queryKey: issueQueryKeys.changedFiles(detail?.issue.number ?? 0, ref),
    queryFn: async (): Promise<readonly ChangedFile[]> => (detail === null ? [] : fetchIssueChangedFiles(detail)),
    staleTime: Infinity,
  });
}

export function personCommentsOptions(issueNumber: number, pullRequestNumber: number | null, changedAt: string) {
  return queryOptions({
    queryKey: issueQueryKeys.personComments(issueNumber, changedAt),
    queryFn: (): Promise<PersonComments> => fetchPersonComments(issueNumber, pullRequestNumber),
    staleTime: Infinity,
  });
}
