import { EngineWorkflow, ROLES, RoleKey, type Role } from "@/config/engine";
import { findBaseIssue } from "@/features/logs/utils/base-issue";
import { getTargetKey, parseRunTarget } from "@/features/logs/utils/log-target";
import { makeLatestLogMap, parseTarget } from "@/features/logs/utils/logs";
import { getRunKey } from "@/utils/log-file";
import type { IssueOfPull } from "@/features/logs/types/issue-of-pull";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogRow } from "@/features/logs/types/log-row";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { LogRunState } from "@/features/logs/types/log-run-state";
import type { LogTarget } from "@/features/logs/types/log-target";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { LogFile } from "@/types/log-file";

const PERIODIC_ROLES: string[] = [RoleKey.DISPATCH, RoleKey.WATCH, RoleKey.CLEANUP];
const CHANGEABLE_WORKFLOWS: string[] = [EngineWorkflow.WORK, EngineWorkflow.TEST, EngineWorkflow.REVIEW];
export const NO_DAY_LABEL: string = "날짜 모름";
const DAY_MS: number = 24 * 60 * 60 * 1000;

export function isPeriodicRole(role: string): boolean {
  return PERIODIC_ROLES.includes(role);
}

export function isChangeableRun(run: WorkflowRun): boolean {
  const fileName: string = run.path.slice(run.path.lastIndexOf("/") + 1);
  return CHANGEABLE_WORKFLOWS.includes(fileName);
}

export function makeRunMap(runs: readonly WorkflowRun[]): Map<number, WorkflowRun> {
  const runById: Map<number, WorkflowRun> = new Map<number, WorkflowRun>();
  for (const run of runs) {
    runById.set(run.id, run);
  }
  return runById;
}

export function makeLogRows(
  files: readonly LogFile[],
  runs: Map<number, WorkflowRun>,
  findHeader: (file: LogFile) => LogHeader | null,
  isPeriodicMerged: boolean,
  findIssueOfPull: IssueOfPull = (): null => null,
): LogRow[] {
  const latestLogs: Map<number, LogFile> = makeLatestLogMap(files);
  const rows: LogRow[] = [];
  for (const [key, group] of groupFilesByRun(files, isPeriodicMerged)) {
    const rowFiles: LogFile[] = sortByPeriodicRole(group);
    const { role, runId, attempt }: LogFile = rowFiles[0];
    const run: WorkflowRun | null = runs.get(runId) ?? null;
    const headers: LogHeader[] = rowFiles.map((file: LogFile): LogHeader | null => findHeader(file)).filter((header: LogHeader | null): header is LogHeader => header !== null);
    const headerWithStart: LogHeader | undefined = headers.find((header: LogHeader): boolean => header.started !== "");
    const headerWithIssue: LogHeader | null = headers.find((header: LogHeader): boolean => header.issue !== null) ?? null;
    const target: LogRowTarget | null = findRowTarget(headers, run);
    const isPeriodic: boolean = isPeriodicMerged && isPeriodicRole(role);
    const isLatestAttempt: boolean = latestLogs.get(runId)?.attempt === attempt;

    const headerState: LogRunState | null = findHeaderState(headers);
    // 다시 돌리는 실행은 끝날 때까지 앞 시도의 로그만 있어 GitHub 의 지금 상태를 쓴다
    const isRerunning: boolean = run !== null && run.status !== "completed" && isLatestAttempt;
    const isRunStateFirst: boolean = isPeriodic || isRerunning;

    rows.push({
      key,
      runId,
      role,
      files: rowFiles,
      run,
      isLatestAttempt,
      isPeriodic,
      started: headerWithStart?.started ?? run?.run_started_at ?? null,
      state: pickRunState(run, headerState, isRunStateFirst),
      target,
      issue: findBaseIssue(headerWithIssue, target, findIssueOfPull),
    });
  }
  return fillIssueByPull(rows);
}

function groupFilesByRun(files: readonly LogFile[], isPeriodicMerged: boolean): Map<string, LogFile[]> {
  const groups: Map<string, LogFile[]> = new Map<string, LogFile[]>();
  for (const file of files) {
    const groupName: RoleKey | "periodic" = isPeriodicMerged && isPeriodicRole(file.role) ? "periodic" : file.role;
    const key: string = `${groupName}/${getRunKey(file)}`;
    const group: LogFile[] = groups.get(key) ?? [];
    groups.set(key, [...group, file]);
  }
  return groups;
}

function sortByPeriodicRole(files: readonly LogFile[]): LogFile[] {
  return files.toSorted((left: LogFile, right: LogFile): number => PERIODIC_ROLES.indexOf(left.role) - PERIODIC_ROLES.indexOf(right.role));
}

function findRowTarget(headers: readonly LogHeader[], run: WorkflowRun | null): LogRowTarget | null {
  for (const header of headers) {
    const target: LogTarget | null = parseTarget(header.target);
    if (target !== null) {
      return target;
    }
  }
  return run === null ? null : parseRunTarget(run.display_title);
}

function findHeaderState(headers: readonly LogHeader[]): LogRunState | null {
  if (headers.length === 0 || headers[0].status === "") {
    return null;
  }
  return { status: "completed", conclusion: headers[0].status };
}

function pickRunState(run: WorkflowRun | null, headerState: LogRunState | null, isRunStateFirst: boolean): LogRunState | null {
  if (isRunStateFirst) {
    return run ?? headerState;
  }
  return headerState ?? run;
}

function fillIssueByPull(rows: readonly LogRow[]): LogRow[] {
  const issueByPull: Map<number, number> = new Map<number, number>();
  for (const row of rows) {
    if (row.target?.kind === "pr" && row.issue !== null) {
      issueByPull.set(row.target.number, row.issue);
    }
  }
  return rows.map((row: LogRow): LogRow => {
    if (row.target?.kind !== "pr" || row.issue !== null) {
      return row;
    }
    return { ...row, issue: issueByPull.get(row.target.number) ?? null };
  });
}

export function makeRowsWithoutLog(runs: Iterable<WorkflowRun>, files: readonly LogFile[], isPeriodicMerged: boolean, findIssueOfPull: IssueOfPull = (): null => null): LogRow[] {
  const loggedRunIds: Set<number> = new Set(files.map((file: LogFile): number => file.runId));
  const rows: LogRow[] = [];
  for (const run of runs) {
    const role: Role | undefined = ROLES.find((found: Role): boolean => run.path.endsWith(`/${found.workflow}`));
    if (role === undefined || loggedRunIds.has(run.id)) {
      continue;
    }
    const target: LogRowTarget | null = parseRunTarget(run.display_title);
    rows.push({
      key: `run/${run.id}`,
      runId: run.id,
      role: role.key,
      files: [],
      run,
      isLatestAttempt: true,
      isPeriodic: isPeriodicMerged && isPeriodicRole(role.key),
      started: run.run_started_at,
      state: run,
      target,
      issue: findBaseIssue(null, target, findIssueOfPull),
    });
  }
  return rows;
}

export function mergeRowsByTime(logRows: readonly LogRow[], runRows: readonly LogRow[]): LogRow[] {
  return [...logRows, ...runRows].toSorted(compareNewestFirst);
}

// 다시 돌린 실행은 번호가 그대로라 시각을 먼저 견준다
function compareNewestFirst(left: LogRow, right: LogRow): number {
  const leftTime: string = left.started ?? "";
  const rightTime: string = right.started ?? "";
  if (leftTime !== rightTime) {
    return rightTime.localeCompare(leftTime);
  }
  return right.runId - left.runId;
}

export function isUnreadRow(row: LogRow): boolean {
  return row.started === null && row.state === null && row.target === null;
}

export function filterRowsByTarget(rows: LogRow[], targetKey: string | null): LogRow[] {
  if (targetKey === null) {
    return rows;
  }
  return rows.filter((row: LogRow): boolean => isRowOfTarget(row, targetKey));
}

// 대상을 모르는 줄은 읽어 봐야 그 대상의 줄인지 알 수 있어 함께 넣는다
export function pickRowsToRead(rows: LogRow[], targetKey: string | null): LogRow[] {
  if (targetKey === null) {
    return rows;
  }
  return rows.filter((row: LogRow): boolean => row.target === null || isRowOfTarget(row, targetKey));
}

function isRowOfTarget(row: LogRow, targetKey: string): boolean {
  if (row.target !== null && getTargetKey(row.target) === targetKey) {
    return true;
  }
  return row.issue !== null && targetKey === `issue#${row.issue}`;
}

export interface LogDay {
  label: string;
  rows: LogRow[];
}

export function groupRowsByDay(rows: readonly LogRow[], now: Date = new Date()): LogDay[] {
  const rowsByLabel: Map<string, LogRow[]> = new Map<string, LogRow[]>();
  const noTimeRows: LogRow[] = [];
  for (const row of rows) {
    if (row.started === null) {
      noTimeRows.push(row);
      continue;
    }
    const label: string = getDayLabel(row.started, now);
    const dayRows: LogRow[] = rowsByLabel.get(label) ?? [];
    rowsByLabel.set(label, [...dayRows, row]);
  }

  const days: LogDay[] = [];
  for (const [label, dayRows] of rowsByLabel) {
    days.push({ label, rows: dayRows });
  }
  if (noTimeRows.length > 0) {
    days.push({ label: NO_DAY_LABEL, rows: noTimeRows });
  }
  return days;
}

export function getDayLabel(time: string, now: Date = new Date()): string {
  const date: Date = new Date(time);
  const daysAgo: number = Math.round((getDayStart(now) - getDayStart(date)) / DAY_MS);
  if (daysAgo === 0) {
    return "오늘";
  }
  if (daysAgo === 1) {
    return "어제";
  }
  const dayText: string = `${date.getMonth() + 1}월 ${date.getDate()}일`;
  if (date.getFullYear() === now.getFullYear()) {
    return dayText;
  }
  return `${date.getFullYear()}년 ${dayText}`;
}

function getDayStart(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}
