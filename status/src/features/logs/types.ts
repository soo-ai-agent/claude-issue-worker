import type { StatusTone, LogFile } from "@/types/shared";
import type { RoleKey } from "@/config/engine";
import type { WorkflowRun } from "@/types/github";

export interface ClaudeLogBody {
  text: string;
  limit: number;
  compact: boolean;
  wrap: boolean;
}

export type IssueOfPull = (pullNumber: number) => number | null;

export interface LogDay {
  label: string;
  rows: LogRow[];
}

export interface LogFact {
  label: string;
  value: string;
  tone: StatusTone;
}

export interface LogFileResult {
  file: LogFile;
  summaryState: RowSummaryState;
}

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

export interface LogListResult {
  status: "success";
  hasNoLogs: boolean;
  isNoLogsCompact: boolean;
  hasTable: boolean;
  isTruncated: boolean;
  rowCount: number;
  runningCount: number;
  failedCount: number;
  days: LogListDay[];
  unreadCount: number;
}

export type LogListBody = { status: "pending" } | LogListResult;

export interface LogListDay {
  label: string;
  items: LogListItem[];
  unreadRowCount: number;
  unreadFiles: LogFile[];
}

export interface LogListItem {
  row: LogRow;
  issueTitle: string | null;
  filterSearch: string | null;
  periodicIssues: number[];
  results: LogFileResult[];
  canChangeRun: boolean;
}

export type LogRowTarget = LogTarget | WorkspaceTarget;

export interface LogRow {
  key: string;
  runId: number;
  role: RoleKey;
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

export interface LogSection {
  title: string;
  lines: LogLine[];
}

export interface LogSummary {
  facts: LogFact[];
  handoff: string;
  fromLog: boolean;
}

export interface LogTarget {
  kind: "issue" | "pr";
  number: number;
}

export enum LogViewKind {
  Log = "log",
  Claude = "claude",
}

export interface RowSummary extends LogSummary {
  doneText: string;
}

export type RowSummaryState =
  | { status: "unread" }
  | { status: "pending" }
  | { status: "error" }
  | { status: "success"; summary: RowSummary };

export interface RunChange {
  run: WorkflowRun;
  roleName: string;
  kind: "rerun" | "cancel";
}

export interface WorkspaceTarget {
  kind: "workspace";
  name: string;
  thread: string | null;
}
