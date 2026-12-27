import type { Commit, WorkflowRun, Issue, PullRequest } from "@/types/github";
import type { Turn, LogFile } from "@/types/shared";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import type { RelayCard } from "@/features/dashboard/utils/relay";

export enum Actor {
  PERSON = "사람",
  DISPATCH = "착수",
  WORKER = "일꾼",
  TESTER = "테스터",
  REVIEWER = "리뷰어",
  ENGINE = "엔진",
}

export enum BodyMode {
  PREVIEW = "preview",
  EDIT = "edit",
}

export enum ChecklistSource {
  BODY = "body",
  COMMENT = "comment",
  NONE = "none",
}

export interface CommitEntryView {
  commit: Commit;
  order: number;
  subject: string;
  taskNumberText: string | null;
  isBig: boolean;
}

export interface CommitGroupView {
  label: string;
  entries: CommitEntryView[];
}

export interface CommitStatus {
  id: number;
  context: string;
  state: string;
  target_url: string | null;
}

export interface DraftConversationView {
  turnRows: DraftTurnRow[];
  waitingPrompt: string | null;
  isQueued: boolean;
  runsWithoutReply: WorkflowRun[];
  isEmpty: boolean;
  isBusy: boolean;
  message: string;
  changeMessage: (message: string) => void;
  canSend: boolean;
  send: () => void;
  sendError: Error | null;
  isOldWorkflow: boolean;
  threadError: Error | null;
}

export interface DraftEditorView {
  title: string;
  changeTitle: (title: string) => void;
  body: string;
  changeBody: (body: string) => void;
  bodyMode: BodyMode;
  changeBodyMode: (mode: BodyMode) => void;
  isReady: boolean;
  checklistCount: number;
  receivedAt: string | null;
  isBusy: boolean;
  isCreatingIssue: boolean;
  createdIssue: Issue | null;
  createError: Error | null;
  createIssue: () => void;
}

export interface DraftTurnRow {
  turn: Turn;
  isStopped: boolean;
}

export interface FlowColumnView {
  stage: Stage;
  totalCount: number;
  cards: IssueCard[];
}

export interface IssueCard {
  issue: Issue;
  pullRequest: PullRequest | null;
  state: StageState;
}

export interface IssueChecklist {
  source: ChecklistSource;
  items: string[];
}

export interface IssueRowAction {
  label: string;
  path: string;
}

export interface IssueRowView {
  card: IssueCard;
  sentence: string | null;
  firstAction: IssueRowAction | null;
}

export interface LogFinder {
  getLatestLogByRun: (files: LogFile[]) => Map<number, LogFile>;
  findRunIdInText: (text: string | null) => number | null;
}

export interface Merge {
  number: number;
  // 그사이 새 커밋이 들어오면 GitHub 이 이 값을 보고 409 로 병합을 막는다.
  sha: string;
  method: string;
}

export enum PersonCause {
  HALTED = "halted",
  WORKING_TOO_LONG = "stale",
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

export interface PersonTodoItem {
  card: IssueCard;
  person: PersonGuideWithReason;
}

export enum Progress {
  RUNNING = "running",
  WAITING = "waiting",
  NEEDS_PERSON = "needs-person",
  LIMITED = "limited",
}

export enum PullRequestPhase {
  OPEN = "open",
  MERGED = "merged",
  CLOSED = "closed",
}

export interface RelayCardView {
  card: RelayCard;
  log: LogFile | null;
}

export interface RelayRoundView {
  round: number;
  cards: RelayCardView[];
}

export type StageState =
  | { progress: Progress.RUNNING; stage: Stage; since: string }
  | { progress: Progress.WAITING; stage: Stage }
  | { progress: Progress.LIMITED; stage: Stage }
  | { progress: Progress.NEEDS_PERSON; stage: Stage.PERSON; cause: PersonCause };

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

export enum TaskState {
  DONE = "done",
  DOING = "doing",
  TODO = "todo",
}

export enum TimeUnit {
  HOUR = "시간",
  DAY = "일",
}

export interface TimelineDay {
  day: string;
  events: TimelineEvent[];
}

export interface TimelineEvent {
  time: string;
  numberText: string;
  actor: Actor;
  text: string;
  url: string;
}

export interface TimelineLaneView {
  lane: TimelineLane;
  barLeft: string;
  barWidth: string;
  markers: TimelineMarkerView[];
}

export interface TimelineLane {
  key: string;
  card: IssueCard | null;
  events: TimelineEvent[];
}

export interface TimelineMarkerView {
  leftPercent: string;
  events: TimelineEvent[];
}

export interface ToCommentState {
  toComment: true;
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
