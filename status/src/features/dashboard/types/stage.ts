import type { Issue, PullRequest } from "@/types/github";

export enum Stage {
  QUEUE = "queue",
  WORK = "work",
  TEST = "test",
  REVIEW = "review",
  CI = "ci",
  MERGE = "merge",
  CLOSED = "closed",
  PERSON = "person",
}

export enum Progress {
  RUNNING = "running",
  WAITING = "waiting",
  NEEDS_PERSON = "needs-person",
  LIMITED = "limited",
}

/**
 * 사람이 할 일이 생긴 까닭입니다. 앞의 다섯(HALTED ~ LIMIT)은 라벨만으로 알 수 있고(목록 화면), 나머지는 엔진이 남긴 코멘트를 읽어야 알 수 있어요(이슈 화면).
 * 까닭마다의 문장과 할 일은 utils/person.ts 의 표 한 곳에 있어요.
 */
export enum PersonCause {
  HALTED = "halted",
  STALE = "stale",
  NOT_STARTED = "not-started",
  MERGE = "merge",
  LIMIT = "limit",
  QUESTION = "question",
  NO_CHANGE = "no-change",
  TEST_ROUNDS = "test-rounds",
  TEST_UNKNOWN = "test-unknown",
  TEST_BY_PERSON = "test-by-person",
  REVIEW_ROUNDS = "review-rounds",
  REVIEW_UNKNOWN = "review-unknown",
  CI_ROUNDS = "ci-rounds",
  MERGE_FAILED = "merge-failed",
  NEXT_FAILED = "next-failed",
  SETTINGS_MISSING = "settings-missing",
  FORBIDDEN_FILES = "forbidden-files",
  WORK_FAILED = "work-failed",
  CHECK_FAILED = "check-failed",
}

/** 이슈가 지금 어디에 있는지입니다. 도는 실행이 있으면 Running, 사람이 봐야 하면 NeedsPerson, 사용량 한도로 쉬면 Limited 입니다. */
export type StageState =
  | { readonly progress: Progress.RUNNING; readonly stage: Stage; readonly since: string }
  | { readonly progress: Progress.WAITING; readonly stage: Stage }
  | { readonly progress: Progress.LIMITED; readonly stage: Stage }
  | { readonly progress: Progress.NEEDS_PERSON; readonly stage: Stage.PERSON; readonly cause: PersonCause };

export interface IssueCard {
  readonly issue: Issue;
  // 일꾼이 PR 을 만들기 전에는 PR 이 없다
  readonly pullRequest: PullRequest | null;
  readonly state: StageState;
}
