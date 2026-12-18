import type { Issue, PullRequest } from "@/types/github";

export enum Stage {
  Queue = "queue",
  Work = "work",
  Test = "test",
  Review = "review",
  Merge = "merge",
  Closed = "closed",
  Person = "person",
}

export enum Progress {
  Running = "running",
  Waiting = "waiting",
  NeedsPerson = "needs-person",
}

/** 이슈가 지금 어디에 있는지입니다. 도는 실행이 있으면 Running, 사람이 봐야 하면 NeedsPerson 입니다. */
export type StageState =
  | { readonly progress: Progress.Running; readonly stage: Stage; readonly since: string }
  | { readonly progress: Progress.Waiting; readonly stage: Stage }
  | { readonly progress: Progress.NeedsPerson; readonly stage: Stage.Person; readonly reason: string };

export interface IssueCard {
  readonly issue: Issue;
  // 일꾼이 PR 을 만들기 전에는 PR 이 없다
  readonly pullRequest: PullRequest | null;
  readonly state: StageState;
}

export interface PersonItem {
  readonly issue: Issue;
  readonly reason: string;
}
