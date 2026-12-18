import { fetchBoard } from "@/api/board";
import { fetchBranchCommits, findPullRequest } from "@/api/branch";
import { api } from "@/api/common/client";
import { branchOfIssue } from "@/config/dashboard";
import type { Board, BranchCommits, TimelineSource } from "@/types/dashboard";
import type { Comment, Issue, Label, PullRequest, Repository, RepositoryIssueEvent } from "@/types/github";

const WORKING_LABEL: string = "claude-working";

export const timelineQueryKeys = {
  timeline: ["timeline"] as const,
};

async function fetchIssueBranchCommits(issue: Issue, board: Board, defaultBranch: string): Promise<BranchCommits> {
  const branch: string = branchOfIssue(issue.number);
  const pullRequest: PullRequest | null = findPullRequest(board.pullRequests, branch);
  let baseBranch: string = defaultBranch;
  if (pullRequest !== null) {
    baseBranch = pullRequest.base.ref;
  }
  return { issueNumber: issue.number, commits: await fetchBranchCommits(baseBranch, branch) };
}

export async function fetchTimeline(): Promise<TimelineSource> {
  const boardRequest: Promise<Board> = fetchBoard();
  const labelEventsRequest: Promise<RepositoryIssueEvent[]> = api.get<RepositoryIssueEvent[]>(
    "/issues/events?per_page=100",
  );
  const commentsRequest: Promise<Comment[]> = api.get<Comment[]>(
    "/issues/comments?sort=created&direction=desc&per_page=100",
  );
  const repositoryRequest: Promise<Repository> = api.get<Repository>("");

  const board: Board = await boardRequest;
  const repository: Repository = await repositoryRequest;
  const workingIssues: Issue[] = board.issues.filter((issue: Issue) =>
    issue.labels.some((label: Label) => label.name === WORKING_LABEL));
  const branchCommitsRequests: Promise<BranchCommits>[] = workingIssues.map((issue: Issue) =>
    fetchIssueBranchCommits(issue, board, repository.default_branch));

  return {
    board: board,
    labelEvents: await labelEventsRequest,
    comments: await commentsRequest,
    branchCommits: await Promise.all(branchCommitsRequests),
  };
}
