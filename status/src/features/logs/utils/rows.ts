import { EngineWorkflow, ROLES, type Role, RoleKey } from "@/config/engine";
import type { IssueOfPull } from "@/features/logs/types/issue-of-pull";
import type { LogDay } from "@/features/logs/types/log-day";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogRow } from "@/features/logs/types/log-row";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { LogRunState } from "@/features/logs/types/log-run-state";
import type { LogTarget } from "@/features/logs/types/log-target";
import { findBaseIssue } from "@/features/logs/utils/base-issue";
import { parseRunTarget, getTargetKey } from "@/features/logs/utils/log-target";
import { makeLatestLogMap, parseTarget } from "@/features/logs/utils/logs";
import { getRunKey } from "@/utils/log-file";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { LogFile } from "@/types/log-file";

const PERIODIC_ROLES: readonly RoleKey[] = [RoleKey.DISPATCH, RoleKey.WATCH, RoleKey.CLEANUP];
export const NO_DAY_LABEL: string = "날짜 모름";
const DAY_MS: number = 24 * 60 * 60 * 1000;

export function isPeriodicRole(role: string): boolean {
  return (PERIODIC_ROLES as readonly string[]).includes(role);
}

function groupFilesByRun(files: readonly LogFile[], mergePeriodic: boolean): Map<string, LogFile[]> {
  const groups: Map<string, LogFile[]> = new Map();
  for (const file of files) {
    const groupName: string = mergePeriodic && isPeriodicRole(file.role) ? "periodic" : file.role;
    const key: string = `${groupName}/${getRunKey(file)}`;
    groups.set(key, [...(groups.get(key) ?? []), file]);
  }
  return groups;
}

function sortByPeriodicRole(files: readonly LogFile[]): LogFile[] {
  return files.toSorted((left: LogFile, right: LogFile): number => PERIODIC_ROLES.indexOf(left.role) - PERIODIC_ROLES.indexOf(right.role));
}

function findRowTarget(headers: readonly LogHeader[], run: WorkflowRun | null): LogRowTarget | null {
  const headerTargets: LogTarget[] = headers.flatMap((header: LogHeader): LogTarget | [] => parseTarget(header.target) ?? []);
  if (headerTargets.length > 0) {
    return headerTargets[0];
  }
  return run === null ? null : parseRunTarget(run.display_title);
}

function findHeaderState(header: LogHeader | null): LogRunState | null {
  return header === null || header.status === "" ? null : { status: "completed", conclusion: header.status };
}

function fillIssueByPull(rows: readonly LogRow[]): LogRow[] {
  const issueByPull: Map<number, number> = new Map();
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

export function makeLogRows(files: readonly LogFile[], runs: ReadonlyMap<number, WorkflowRun>, findHeader: (file: LogFile) => LogHeader | null, mergePeriodic: boolean, findIssueOfPull: IssueOfPull = (): null => null): LogRow[] {
  const latestLogs: Map<number, LogFile> = makeLatestLogMap(files);

  function makeRow([key, group]: [string, LogFile[]]): LogRow {
    const rowFiles: LogFile[] = sortByPeriodicRole(group);
    const { role, runId, attempt }: LogFile = rowFiles[0];
    const headers: LogHeader[] = rowFiles.flatMap((file: LogFile): LogHeader | [] => findHeader(file) ?? []);
    const run: WorkflowRun | null = runs.get(runId) ?? null;
    const target: LogRowTarget | null = findRowTarget(headers, run);
    const isPeriodic: boolean = mergePeriodic && isPeriodicRole(role);
    const isLatestAttempt: boolean = latestLogs.get(runId)?.attempt === attempt;
    // 다시 돌리는 실행은 끝날 때까지 앞 시도의 로그만 있어 GitHub 의 지금 상태를 쓴다
    const isRerunning: boolean = run !== null && run.status !== "completed" && isLatestAttempt;
    const shouldUseRunState: boolean = isPeriodic || isRerunning;
    const headerState: LogRunState | null = findHeaderState(headers[0] ?? null);
    return {
      key: key,
      runId: runId,
      role: role,
      files: rowFiles,
      run: run,
      isLatestAttempt: isLatestAttempt,
      isPeriodic: isPeriodic,
      started: headers.find((header: LogHeader): boolean => header.started !== "")?.started ?? run?.run_started_at ?? null,
      state: shouldUseRunState ? run ?? headerState : headerState ?? run,
      target: target,
      issue: findBaseIssue(headers.find((header: LogHeader): boolean => header.issue !== null) ?? null, target, findIssueOfPull),
    };
  }

  return fillIssueByPull([...groupFilesByRun(files, mergePeriodic)].map(makeRow));
}

export function findRunRole(run: WorkflowRun): RoleKey | null {
  return ROLES.find((role: Role): boolean => run.path.endsWith(`/${role.workflow}`))?.key ?? null;
}

const CHANGEABLE_WORKFLOWS: readonly string[] = [EngineWorkflow.WORK, EngineWorkflow.TEST, EngineWorkflow.REVIEW];

export function isChangeableRun(run: WorkflowRun): boolean {
  return CHANGEABLE_WORKFLOWS.includes(run.path.slice(run.path.lastIndexOf("/") + 1));
}

export function makeRunMap(runs: WorkflowRun[]): Map<number, WorkflowRun> {
  return new Map(runs.map((run: WorkflowRun): [number, WorkflowRun] => [run.id, run]));
}

export function makeRowsWithoutLog(runs: Iterable<WorkflowRun>, files: readonly LogFile[], mergePeriodic: boolean, findIssueOfPull: IssueOfPull = (): null => null): LogRow[] {
  const loggedRunIds: Set<number> = new Set(files.map((file: LogFile): number => file.runId));
  return [...runs].flatMap((run: WorkflowRun): LogRow[] => {
    const role: RoleKey | null = findRunRole(run);
    if (role === null || loggedRunIds.has(run.id)) {
      return [];
    }
    const target: LogRowTarget | null = parseRunTarget(run.display_title);
    return [{
      key: `run/${run.id}`,
      runId: run.id,
      role: role,
      files: [],
      run: run,
      isLatestAttempt: true,
      isPeriodic: mergePeriodic && isPeriodicRole(role),
      started: run.run_started_at,
      state: run,
      target: target,
      issue: findBaseIssue(null, target, findIssueOfPull),
    }];
  });
}

export function mergeRowsByRun(logRows: readonly LogRow[], runRows: readonly LogRow[]): LogRow[] {
  return [...logRows, ...runRows].toSorted((left: LogRow, right: LogRow): number => right.runId - left.runId);
}

export function isUnreadRow(row: LogRow): boolean {
  return row.started === null && row.state === null && row.target === null;
}

function isRowOfTarget(row: LogRow, targetKey: string): boolean {
  return (row.target !== null && getTargetKey(row.target) === targetKey) || (row.issue !== null && targetKey === `issue#${row.issue}`);
}

export function filterRowsByTarget(rows: readonly LogRow[], targetKey: string | null): LogRow[] {
  return targetKey === null ? [...rows] : rows.filter((row: LogRow): boolean => isRowOfTarget(row, targetKey));
}

export function pickRowsToRead(rows: readonly LogRow[], targetKey: string | null): LogRow[] {
  return targetKey === null ? [...rows] : rows.filter((row: LogRow): boolean => row.target === null || isRowOfTarget(row, targetKey));
}

function getDayStart(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function getDayLabel(time: string, now: Date = new Date()): string {
  const date: Date = new Date(time);
  const days: number = Math.round((getDayStart(now) - getDayStart(date)) / DAY_MS);
  if (days === 0) {
    return "오늘";
  }
  if (days === 1) {
    return "어제";
  }
  const dayText: string = `${date.getMonth() + 1}월 ${date.getDate()}일`;
  return date.getFullYear() === now.getFullYear() ? dayText : `${date.getFullYear()}년 ${dayText}`;
}

export function groupRowsByDay(rows: readonly LogRow[], now: Date = new Date()): LogDay[] {
  const days: Map<string, LogRow[]> = new Map();
  const noTimeRows: LogRow[] = [];
  for (const row of rows) {
    if (row.started === null) {
      noTimeRows.push(row);
      continue;
    }
    const label: string = getDayLabel(row.started, now);
    days.set(label, [...(days.get(label) ?? []), row]);
  }
  const result: LogDay[] = [...days].map(([label, dayRows]: [string, LogRow[]]): LogDay => ({ label: label, rows: dayRows }));
  return noTimeRows.length === 0 ? result : [...result, { label: NO_DAY_LABEL, rows: noTimeRows }];
}
