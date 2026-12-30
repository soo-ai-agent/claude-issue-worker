import type { Commit, Issue, PullRequest } from "@/types/github";
import type { Turn } from "@/types/shared";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";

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

export type StageState =
  | { progress: Progress.RUNNING; stage: Stage; since: string }
  | { progress: Progress.WAITING; stage: Stage }
  | { progress: Progress.LIMITED; stage: Stage }
  | { progress: Progress.NEEDS_PERSON; stage: Stage.PERSON; cause: PersonCause };

export enum PersonCause {
  HALTED = "halted",
  WORKING_TOO_LONG = "stale",
  NOT_STARTED = "not-started",
  MERGE = "merge",
  LIMIT = "limit",
  REPLIED = "replied",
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

export interface IssueCard {
  issue: Issue;
  pullRequest: PullRequest | null;
  state: StageState;
}

export interface PersonTodoItem {
  card: IssueCard;
  person: PersonGuideWithReason;
}

export interface WorkRound {
  round: number;
  tasks: WorkTask[];
  otherCommits: Commit[];
}

export interface WorkTask {
  number: number;
  text: string;
  state: TaskState;
  commits: Commit[];
}

export enum TaskState {
  DONE = "done",
  DOING = "doing",
  TODO = "todo",
}

export interface Merge {
  number: number;
  // 그사이 새 커밋이 들어오면 GitHub 이 이 값을 보고 409 로 병합을 막는다.
  sha: string;
  method: string;
}

export enum Actor {
  PERSON = "사람",
  DISPATCH = "착수",
  WORKER = "일꾼",
  TESTER = "테스터",
  REVIEWER = "리뷰어",
  ENGINE = "엔진",
}

export interface TimelineEvent {
  time: string;
  numberText: string;
  isPullRequest: boolean;
  actor: Actor;
  text: string;
  url: string;
}

export interface TimelineDay {
  day: string;
  events: TimelineEvent[];
}

export interface TimelineLane {
  key: string;
  card: IssueCard | null;
  events: TimelineEvent[];
}

export enum TimeUnit {
  HOUR = "시간",
  DAY = "일",
}

export interface DraftTurnRow {
  turn: Turn;
  isStopped: boolean;
}

export enum BodyMode {
  PREVIEW = "preview",
  EDIT = "edit",
}
