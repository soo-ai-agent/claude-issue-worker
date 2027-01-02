import { keepPreviousData, queryOptions, type Query } from "@tanstack/react-query";

import { getRoleRuns, readIssue, type IssueResponse } from "@/lib/github/board";
import { getBranchChanges, getBranchCommits, getTreeAt, readPullRequest, type PullRequestResponse } from "@/lib/github/branch";
import { api } from "@/lib/api-client";
import { getAllPages, getComments, readComment, type CommentResponse } from "@/lib/github/comments";
import { getRepository } from "@/lib/github/repository";
import { REPOSITORY, getIssueBranch, getRunUrl } from "@/config/dashboard";
import { JOB_WAIT_INTERVAL_MS, LIVE_INTERVAL_MS, RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { EngineLabel } from "@/config/engine";
import type { ChangedFile, IssueDetail, NewIssue, PersonComments, CodeTree } from "@/types/shared";
import type { Comment, Commit, Issue, IssueEvent, WorkflowRun, Repository } from "@/types/github";

export interface IssueChange {
  issueNumber: number;
  title: string;
  body: string;
}

export const issueQueryKeys = {
  all: ["issue"] as const,
  detail: (issueNumber: number): readonly ["issue", number] => ["issue", issueNumber] as const,
  commitFiles: (sha: string): readonly ["commit-files", string] => ["commit-files", sha] as const,
  comment: (id: number): readonly ["comment", number] => ["comment", id] as const,
  jobUrl: (runId: number): readonly ["job-url", number] => ["job-url", runId] as const,
  codeTree: (ref: string): readonly ["code-tree", string] => ["code-tree", ref] as const,
  changedFiles: (issueNumber: number, ref: string): readonly ["issue-changed-files", number, string] => ["issue-changed-files", issueNumber, ref] as const,
  personComments: (issueNumber: number, changedAt: string): readonly ["person-comments", number, string] => ["person-comments", issueNumber, changedAt] as const,
};

async function getComment(id: number): Promise<Comment> {
  return readComment(await api.getLive<CommentResponse>(`/issues/comments/${id}`));
}

interface JobList {
  jobs: { html_url: string | null }[];
}

async function getJobUrl(runId: number): Promise<string> {
  const list: JobList = await api.get<JobList>(`/actions/runs/${runId}/jobs`);
  return list.jobs[0]?.html_url ?? getRunUrl(runId);
}

async function getPersonComments(issueNumber: number, pullRequestNumber: number | null): Promise<PersonComments> {
  const [comments, pullRequestComments]: [Comment[], Comment[]] = await Promise.all([getComments(issueNumber), pullRequestNumber === null ? [] : getComments(pullRequestNumber)]);
  return { comments, pullRequestComments };
}

function getEvents(number: number): Promise<IssueEvent[]> {
  return getAllPages<IssueEvent>(`/issues/${number}/events`);
}

type IssueParts = Pick<IssueDetail, "issue" | "comments" | "issueEvents" | "runs">;
type PullRequestParts = Pick<IssueDetail, "pullRequest" | "pullRequestComments" | "pullRequestEvents" | "commits">;

async function getPullRequestParts(pullRequestNumber: number): Promise<PullRequestParts> {
  const [pullRequest, comments, events, commits]: [PullRequestResponse, Comment[], IssueEvent[], Commit[]] = await Promise.all([
    // PR 목록에는 mergeable 이 없어 PR 하나를 다시 읽는다
    api.get<PullRequestResponse>(`/pulls/${pullRequestNumber}`),
    getComments(pullRequestNumber),
    getEvents(pullRequestNumber),
    // 병합된 뒤 브랜치를 비교하면 비거나 404 가 나지만 PR 의 커밋은 남는다
    getAllPages<Commit>(`/pulls/${pullRequestNumber}/commits`),
  ]);
  return { pullRequest: readPullRequest(pullRequest), pullRequestComments: comments, pullRequestEvents: events, commits };
}

async function getIssueDetail(issueNumber: number): Promise<IssueDetail> {
  const owner: string = REPOSITORY.split("/")[0];
  const branch: string = getIssueBranch(issueNumber);
  const [issue, comments, issueEvents, pullRequests, runs, repository]: [IssueResponse, Comment[], IssueEvent[], PullRequestResponse[], WorkflowRun[], Repository] = await Promise.all([
    api.get<IssueResponse>(`/issues/${issueNumber}`),
    getComments(issueNumber),
    getEvents(issueNumber),
    api.get<PullRequestResponse[]>(`/pulls?head=${owner}:${encodeURIComponent(branch)}&state=all&per_page=1`),
    getRoleRuns(),
    getRepository(),
  ]);
  const issueParts: IssueParts = { issue: readIssue(issue), comments, issueEvents, runs };

  if (pullRequests.length === 0) {
    return {
      ...issueParts,
      pullRequest: null,
      pullRequestComments: [],
      pullRequestEvents: [],
      commits: await getBranchCommits(repository.default_branch, branch),
    };
  }
  const pullRequestParts: PullRequestParts = await getPullRequestParts(pullRequests[0].number);
  return { ...issueParts, ...pullRequestParts };
}

interface CommitDetail {
  files: ChangedFile[];
}

async function getCommitFiles(sha: string): Promise<ChangedFile[]> {
  const commit: CommitDetail = await api.get<CommitDetail>(`/commits/${encodeURIComponent(sha)}`);
  return commit.files;
}

export const CHANGED_FILES_MAX: number = 100;

async function getIssueChangedFiles(detail: IssueDetail): Promise<ChangedFile[]> {
  if (detail.pullRequest !== null) {
    return api.get<ChangedFile[]>(`/pulls/${detail.pullRequest.number}/files?per_page=${CHANGED_FILES_MAX}`);
  }
  if (detail.commits.length === 0) {
    return [];
  }
  return getBranchChanges(getIssueBranch(detail.issue.number));
}

export async function createIssue(newIssue: NewIssue): Promise<Issue> {
  const response: IssueResponse = await api.post<IssueResponse>("/issues", { ...newIssue, labels: [EngineLabel.CLAUDE] });
  return readIssue(response);
}

export async function updateIssue(change: IssueChange): Promise<Issue> {
  const response: IssueResponse = await api.patch<IssueResponse>(`/issues/${change.issueNumber}`, {
    title: change.title,
    body: change.body,
  });
  return readIssue(response);
}

export async function createComment(issueNumber: number, body: string): Promise<Comment> {
  return readComment(await api.post<CommentResponse>(`/issues/${issueNumber}/comments`, { body }));
}

export async function closeIssue(issueNumber: number): Promise<Issue> {
  return readIssue(await api.patch<IssueResponse>(`/issues/${issueNumber}`, { state: "closed" }));
}

export function jobUrlOptions(runId: number) {
  return queryOptions({
    queryKey: issueQueryKeys.jobUrl(runId),
    queryFn: (): Promise<string> => getJobUrl(runId),
    refetchInterval: (query: Query<string, Error, string, readonly ["job-url", number]>): number | false => {
      const isJobMissing: boolean = query.state.data === getRunUrl(runId);
      return isJobMissing ? JOB_WAIT_INTERVAL_MS : false;
    },
  });
}

export function issueDetailOptions(issueNumber: number) {
  return queryOptions({
    queryKey: issueQueryKeys.detail(issueNumber),
    queryFn: (): Promise<IssueDetail> => getIssueDetail(issueNumber),
    refetchInterval: RELOAD_INTERVAL_MS,
    staleTime: RELOAD_INTERVAL_MS,
  });
}

export function commitFilesOptions(sha: string) {
  return queryOptions({
    queryKey: issueQueryKeys.commitFiles(sha),
    queryFn: (): Promise<ChangedFile[]> => getCommitFiles(sha),
    enabled: sha !== "",
    staleTime: Infinity,
  });
}

export function commentOptions(id: number) {
  return queryOptions({
    queryKey: issueQueryKeys.comment(id),
    queryFn: (): Promise<Comment> => getComment(id),
    refetchInterval: LIVE_INTERVAL_MS,
  });
}

export function codeTreeOptions(ref: string) {
  return queryOptions({
    queryKey: issueQueryKeys.codeTree(ref),
    queryFn: (): Promise<CodeTree> => getTreeAt(ref),
    staleTime: ref === "HEAD" ? 0 : Infinity,
    enabled: ref !== "",
    // 앞 목록을 지우면 새 커밋을 읽는 동안 화면이 모두 사라져 쓰던 커밋 글을 잃는다
    placeholderData: keepPreviousData,
  });
}

export function issueChangedFilesOptions(detail: IssueDetail | null, ref: string) {
  return queryOptions({
    queryKey: issueQueryKeys.changedFiles(detail?.issue.number ?? 0, ref),
    queryFn: (): ChangedFile[] | Promise<ChangedFile[]> => (detail === null ? [] : getIssueChangedFiles(detail)),
    staleTime: Infinity,
  });
}

export function personCommentsOptions(issueNumber: number, pullRequestNumber: number | null, changedAt: string) {
  return queryOptions({
    queryKey: issueQueryKeys.personComments(issueNumber, changedAt),
    queryFn: (): Promise<PersonComments> => getPersonComments(issueNumber, pullRequestNumber),
    staleTime: Infinity,
  });
}
