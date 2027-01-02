import { EngineWorkflow, ROLES, RoleKey, type Role } from "@/config/engine";
import { findBaseIssue } from "@/features/logs/utils/base-issue";
import { getTargetKey, parseRunTarget } from "@/features/logs/utils/log-target";
import { makeLatestLogMap, parseTarget } from "@/features/logs/utils/logs";
import { getRunKey } from "@/utils/log-file";
import type { IssueOfPull, LogHeader, LogRow, LogRowTarget, LogRunState, LogTarget } from "@/features/logs/types";
import type { WorkflowRun } from "@/types/github";
import type { LogFile } from "@/types/shared";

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
  headerByFile: Map<LogFile, LogHeader>,
  isPeriodicMerged: boolean,
  findIssueOfPull: IssueOfPull = (): null => null,
): LogRow[] {
  const latestLogs: Map<number, LogFile> = makeLatestLogMap(files);
  const rows: LogRow[] = [];
  for (const [key, group] of groupFilesByRun(files, isPeriodicMerged)) {
    const rowFiles: LogFile[] = sortByPeriodicRole(group);
    const { role, runId, attempt }: LogFile = rowFiles[0];
    const run: WorkflowRun | null = runs.get(runId) ?? null;
    const headers: LogHeader[] = rowFiles.flatMap((file: LogFile): LogHeader | [] => headerByFile.get(file) ?? []);
    const headerIssue: number | null = headers.find((header: LogHeader): boolean => header.issue !== null)?.issue ?? null;
    const target: LogRowTarget | null = findRowTarget(headers, run);
    const isPeriodic: boolean = isPeriodicMerged && isPeriodicRole(role);
    const isLatestAttempt: boolean = latestLogs.get(runId)?.attempt === attempt;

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
      started: findStarted(headers, run),
      state: findRunState(headers, run, isRunStateFirst),
      target,
      issue: findBaseIssue(target, headerIssue, findIssueOfPull),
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

export function findRowTarget(headers: readonly LogHeader[], run: WorkflowRun | null): LogRowTarget | null {
  for (const header of headers) {
    const target: LogTarget | null = parseTarget(header.target);
    if (target !== null) {
      return target;
    }
  }
  return run === null ? null : parseRunTarget(run.display_title);
}

function findStarted(headers: readonly LogHeader[], run: WorkflowRun | null): string {
  if (headers.length > 0) {
    return headers[0].started;
  }
  return run === null ? "" : run.run_started_at;
}

function findRunState(headers: readonly LogHeader[], run: WorkflowRun | null, isRunStateFirst: boolean): LogRunState | null {
  if (run !== null && (isRunStateFirst || headers.length === 0)) {
    return run;
  }
  return headers.length === 0 ? null : { status: "completed", conclusion: headers[0].status };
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
      issue: findBaseIssue(target, null, findIssueOfPull),
    });
  }
  return rows;
}

export function mergeRowsByTime(logRows: readonly LogRow[], runRows: readonly LogRow[]): LogRow[] {
  return [...logRows, ...runRows].toSorted(compareNewestFirst);
}

function compareNewestFirst(left: LogRow, right: LogRow): number {
  if (left.started !== right.started) {
    return right.started.localeCompare(left.started);
  }
  return right.runId - left.runId;
}

export function isUnreadRow(row: LogRow): boolean {
  return row.state === null;
}

export function filterRowsByTarget(rows: LogRow[], targetKey: string): LogRow[] {
  if (targetKey === "") {
    return rows;
  }
  return rows.filter((row: LogRow): boolean => isRowOfTarget(row, targetKey));
}

export function pickRowsToRead(rows: LogRow[], targetKey: string): LogRow[] {
  if (targetKey === "") {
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
    if (row.started === "") {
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
