import type { RoleKey } from "@/config/engine";
import type { WorkflowRun } from "@/types/github";
import type { LogFile, StatusTone } from "@/types/shared";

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

export interface LogSummary {
  doneText: string;
  handoff: string;
  isLastLogLine: boolean;
  facts: LogFact[];
}

export interface LogFact {
  label: string;
  value: string;
  tone: StatusTone;
}

export type SummaryState = { status: "unread" } | { status: "pending" } | { status: "error" } | { status: "success"; summary: LogSummary };

export interface LogTarget {
  kind: "issue" | "pr";
  number: number;
}

export interface WorkspaceTarget {
  kind: "workspace";
  name: string;
  thread: string | null;
}

export type LogRowTarget = LogTarget | WorkspaceTarget;

export type IssueOfPull = (pullNumber: number) => number | null;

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

export interface LogListItem {
  row: LogRow;
  issueTitle: string | undefined;
  periodicIssues: number[];
  results: LogFileResult[];
}

export interface LogFileResult {
  file: LogFile;
  summaryState: SummaryState;
}

export interface RunChange {
  run: WorkflowRun;
  roleName: string;
  kind: "rerun" | "cancel";
}
