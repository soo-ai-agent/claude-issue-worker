import type { RoleKey } from "@/config/engine";
import type { WorkflowRun } from "@/types/github";
import type { LogFile, StatusTone } from "@/types/shared";

// 로그 파일의 첫 줄(머리말)에 엔진이 적은 것
export interface LogHeader {
  role: string;
  runId: number;
  attempt: number;
  target: string | null;
  issue: number | null;
  status: string;
  started: string;
  finished: string;
  doneText: string | null;
}

export interface LogLine {
  number: number;
  text: string;
  isError: boolean;
}

export interface LogSection {
  title: string;
  lines: LogLine[];
}

// 로그 글에서 뽑은 요약
export interface LogSummary {
  // 한 일. 예: 「커밋 1개를 만들었어요. PR #8 을 열었어요.」
  doneText: string;
  // 결과. 예: 「테스터에게 넘겼어요」
  handoff: string;
  // 알아본 결과가 없어 handoff 에 로그의 마지막 줄을 그대로 옮겼으면 true
  fromLog: boolean;
  facts: LogFact[];
}

export interface LogFact {
  label: string;
  value: string;
  tone: StatusTone;
}

// unread 는 아직 읽을 차례가 오지 않은 로그다
export type SummaryState =
  | { status: "unread" }
  | { status: "pending" }
  | { status: "error" }
  | { status: "success"; summary: LogSummary };

export interface LogTarget {
  kind: "issue" | "pr";
  number: number;
}

interface WorkspaceTarget {
  kind: "workspace";
  name: string;
  thread: string | null;
}

export type LogRowTarget = LogTarget | WorkspaceTarget;

export type IssueOfPull = (pullNumber: number) => number | null;

// 로그 목록의 한 줄. 실행 한 번이다
export interface LogRow {
  key: string;
  runId: number;
  role: RoleKey;
  // 이 실행이 남긴 로그. 주기 점검을 묶은 줄은 여럿이고, 아직 끝나지 않았으면 비어 있다
  files: LogFile[];
  run: WorkflowRun | null;
  isLatestAttempt: boolean;
  isPeriodic: boolean;
  started: string | null;
  state: LogRunState | null;
  target: LogRowTarget | null;
  issue: number | null;
}

export interface LogRunState {
  status: string;
  conclusion: string | null;
}

// 표에 그릴 한 줄. 줄(row)에 이슈 제목과 로그 요약을 더했다
export interface LogListItem {
  row: LogRow;
  issueTitle: string | undefined;
  // 대상 없이 돈 주기 점검이 손댄 이슈들
  periodicIssues: number[];
  results: LogFileResult[];
}

interface LogFileResult {
  file: LogFile;
  summaryState: SummaryState;
}

// 다시 돌리거나 취소하려고 고른 실행
export interface RunChange {
  run: WorkflowRun;
  roleName: string;
  kind: "rerun" | "cancel";
}
