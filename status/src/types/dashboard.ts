import type {
  Comment, Commit, Issue, IssueEvent, PullRequest, RepositoryIssueEvent, WorkflowRun,
} from "@/types/github";

/** 보드를 그리는 데 읽는 것입니다. */
export interface Board {
  readonly issues: readonly Issue[];
  readonly pullRequests: readonly PullRequest[];
  readonly runs: readonly WorkflowRun[];
  // 착수했지만 작업 중이 아닌 이슈 중 엔진의 질문 뒤에 사람이 답한 이슈
  readonly repliedIssueNumbers: readonly number[];
}

/** 이슈 하나의 화면을 그리는 데 읽는 것입니다. */
export interface IssueDetail {
  readonly issue: Issue;
  readonly comments: readonly Comment[];
  readonly issueEvents: readonly IssueEvent[];
  // 일꾼이 PR 을 만들기 전에는 PR 이 없다
  readonly pullRequest: PullRequest | null;
  readonly pullRequestComments: readonly Comment[];
  readonly pullRequestEvents: readonly IssueEvent[];
  readonly commits: readonly Commit[];
  readonly runs: readonly WorkflowRun[];
}

export interface BranchCommits {
  readonly issueNumber: number;
  readonly commits: readonly Commit[];
}

/** 저장소 전체 타임라인을 그리는 데 읽는 것입니다. */
export interface TimelineSource {
  readonly board: Board;
  readonly labelEvents: readonly RepositoryIssueEvent[];
  readonly comments: readonly Comment[];
  readonly branchCommits: readonly BranchCommits[];
}

export interface NewIssue {
  readonly title: string;
  readonly body: string;
}

export interface IssueChange {
  readonly issueNumber: number;
  readonly title: string;
  readonly body: string;
}
