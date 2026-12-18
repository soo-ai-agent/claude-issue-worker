import type { Commit } from "@/types/github";

export enum TaskState {
  DONE = "done",
  DOING = "doing",
  TODO = "todo",
}

export interface WorkTask {
  readonly number: number;
  readonly text: string;
  readonly state: TaskState;
  readonly commits: readonly Commit[];
}

/** 일꾼이 한 번 돈 결과입니다. 테스트나 리뷰가 실패할 때마다 회차가 하나 올라갑니다. */
export interface WorkRound {
  readonly round: number;
  readonly tasks: readonly WorkTask[];
  readonly otherCommits: readonly Commit[];
}
