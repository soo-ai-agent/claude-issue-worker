import { fetchBoard } from "@/api/board";
import { fetchBranchCommits, findPullRequest } from "@/api/branch";
import { api } from "@/api/common/client";
import { branchOfIssue } from "@/config/dashboard";
import type { Board, BranchCommits, TimelineSource } from "@/types/dashboard";
import type { Comment, Issue, PullRequest, Repository, RepositoryIssueEvent } from "@/types/github";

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
  // claude-working 은 일꾼이 끝나면 떨어지므로, 테스트·리뷰 중인 이슈까지 보려면 열린 이슈나 PR 이 있는 이슈를 읽어요.
  const activeIssues: Issue[] = board.issues.filter((issue: Issue) =>
    issue.state === "open" || findPullRequest(board.pullRequests, branchOfIssue(issue.number)) !== null);
  const branchCommitsRequests: Promise<BranchCommits>[] = activeIssues.map((issue: Issue) =>
    fetchIssueBranchCommits(issue, board, repository.default_branch));

  return {
    board: board,
    labelEvents: await labelEventsRequest,
    comments: await commentsRequest,
    branchCommits: await Promise.all(branchCommitsRequests),
  };
}
