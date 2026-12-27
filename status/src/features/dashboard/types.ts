import type { Commit, WorkflowRun, Issue, PullRequest } from "@/types/github";
import type { Turn, LogFile } from "@/types/shared";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import type { RelayCard } from "@/features/dashboard/utils/relay-card";

// ── 이슈의 단계 ────────────────────────────────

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

// 그 단계가 지금 어떤 상태인가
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

// 사람 확인이 필요한 까닭. 보여 줄 글은 utils/person.ts 에 있다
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

// 이슈 하나와 그 PR, 그리고 지금 단계
export interface IssueCard {
  issue: Issue;
  pullRequest: PullRequest | null;
  state: StageState;
}

// ── 홈, 흐름, 이슈 목록 ────────────────────────

export interface FlowColumnView {
  stage: Stage;
  totalCount: number;
  cards: IssueCard[];
}

export interface IssueRowView {
  card: IssueCard;
  sentence: string | null;
  firstAction: IssueRowAction | null;
}

export interface IssueRowAction {
  label: string;
  path: string;
}

export interface PersonTodoItem {
  card: IssueCard;
  person: PersonGuideWithReason;
}

// ── 이슈 화면: 할 일과 커밋 ────────────────────

// 링크로 옮겨 갈 때 「코멘트 칸으로 가라」고 알리는 표시
export interface ToCommentState {
  toComment: true;
}

export interface IssueChecklist {
  source: ChecklistSource;
  items: string[];
}

export enum ChecklistSource {
  BODY = "body",
  COMMENT = "comment",
  NONE = "none",
}

// 일꾼의 커밋 한 묶음. 테스트나 리뷰가 실패할 때마다 다음 묶음이 시작된다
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

export interface CommitGroupView {
  label: string;
  entries: CommitEntryView[];
}

export interface CommitEntryView {
  commit: Commit;
  order: number;
  subject: string;
  taskNumberText: string | null;
  isBig: boolean;
}

// ── 이슈 화면: PR ──────────────────────────────

export enum PullRequestPhase {
  OPEN = "open",
  MERGED = "merged",
  CLOSED = "closed",
}

export interface CommitStatus {
  id: number;
  context: string;
  state: string;
  target_url: string | null;
}

export interface Merge {
  number: number;
  // 그사이 새 커밋이 들어오면 GitHub 이 이 값을 보고 409 로 병합을 막는다.
  sha: string;
  method: string;
}

// ── 이슈 화면: 역할별 처리 기록 ────────────────

export interface RelayRoundView {
  round: number;
  cards: RelayCardView[];
}

export interface RelayCardView {
  card: RelayCard;
  log: LogFile | null;
}

// 카드의 「로그」 링크를 찾는 함수
export interface LogFinder {
  getLatestLogByRun: (files: LogFile[]) => Map<number, LogFile>;
  findRunIdInText: (text: string | null) => number | null;
}

// ── 타임라인 ───────────────────────────────────

// 그 일을 한 쪽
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

export interface TimelineLaneView {
  lane: TimelineLane;
  barLeft: string;
  barWidth: string;
  markers: TimelineMarkerView[];
}

export interface TimelineMarkerView {
  leftPercent: string;
  events: TimelineEvent[];
}

export enum TimeUnit {
  HOUR = "시간",
  DAY = "일",
}

// ── 새 이슈 초안 ───────────────────────────────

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

export interface DraftTurnRow {
  turn: Turn;
  isStopped: boolean;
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

export enum BodyMode {
  PREVIEW = "preview",
  EDIT = "edit",
}
