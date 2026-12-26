import { EngineWorkflow, ROLES, type Role, RoleKey } from "@/config/engine";
import type { IssueOfPull } from "@/features/logs/types/issue-of-pull";
import type { LogDay } from "@/features/logs/types/log-day";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogRow } from "@/features/logs/types/log-row";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { LogRunState } from "@/features/logs/types/log-run-state";
import type { LogTarget } from "@/features/logs/types/log-target";
import { baseIssueOf } from "@/features/logs/utils/base-issue";
import { parseRunTarget, targetKeyOf } from "@/features/logs/utils/log-target";
import { latestLogByRun, parseTarget } from "@/features/logs/utils/logs";
import { runKeyOf } from "@/utils/log-file";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { LogFile } from "@/types/log-file";

export const PERIODIC_ROLES: readonly RoleKey[] = [RoleKey.DISPATCH, RoleKey.WATCH, RoleKey.CLEANUP];
export const NO_DAY_LABEL: string = "날짜 모름";
const DAY_MS: number = 24 * 60 * 60 * 1000;

export function isPeriodicRole(role: string): boolean {
  return (PERIODIC_ROLES as readonly string[]).includes(role);
}

function stateOfHeader(header: LogHeader | null): LogRunState | null {
  return header === null || header.status === "" ? null : { status: "completed", conclusion: header.status };
}

export function logRowsOf(files: readonly LogFile[], runs: ReadonlyMap<number, WorkflowRun>, headerOf: (file: LogFile) => LogHeader | null, mergePeriodic: boolean, issueOfPull: IssueOfPull = (): null => null): LogRow[] {
  const groups: Map<string, LogFile[]> = new Map();
  const latest: Map<number, LogFile> = latestLogByRun(files);
  for (const file of files) {
    const key: string = mergePeriodic && isPeriodicRole(file.role) ? `periodic/${runKeyOf(file)}` : `${file.role}/${runKeyOf(file)}`;
    groups.set(key, [...(groups.get(key) ?? []), file]);
  }
  const rows: LogRow[] = [...groups].map(([key, group]: [string, LogFile[]]): LogRow => {
    const isPeriodic: boolean = key.startsWith("periodic/");
    const sorted: LogFile[] = isPeriodic
      ? group.toSorted((a: LogFile, b: LogFile): number => PERIODIC_ROLES.indexOf(a.role) - PERIODIC_ROLES.indexOf(b.role))
      : group;
    const headers: LogHeader[] = sorted.flatMap((file: LogFile): LogHeader | [] => headerOf(file) ?? []);
    const run: WorkflowRun | undefined = runs.get(sorted[0].runId);
    const headerTarget: LogRowTarget | null = headers.map((header: LogHeader): LogTarget | null => parseTarget(header.target)).find((target: LogTarget | null): boolean => target !== null) ?? null;
    const target: LogRowTarget | null = headerTarget ?? (run === undefined ? null : parseRunTarget(run.display_title));
    const isLatestAttempt: boolean = latest.get(sorted[0].runId)?.attempt === sorted[0].attempt;
    // 다시 돌리는 실행은 끝날 때까지 앞 시도의 로그만 있어 GitHub 의 지금 상태를 쓴다
    const isRerunning: boolean = run !== undefined && run.status !== "completed" && isLatestAttempt;
    return {
      key: key,
      runId: sorted[0].runId,
      role: sorted[0].role,
      files: sorted,
      run: run ?? null,
      isLatestAttempt: isLatestAttempt,
      isPeriodic: isPeriodic,
      started: headers.find((header: LogHeader): boolean => header.started !== "")?.started ?? run?.run_started_at ?? null,
      state: isPeriodic || isRerunning ? run ?? stateOfHeader(headers[0] ?? null) : stateOfHeader(headers[0] ?? null) ?? run ?? null,
      target: target,
      issue: baseIssueOf(headers.find((header: LogHeader): boolean => header.issue !== null) ?? null, target, issueOfPull),
    };
  });
  const issueOfPulls: Map<number, number> = new Map(rows.flatMap((row: LogRow): [number, number][] =>
    row.target?.kind === "pr" && row.issue !== null ? [[row.target.number, row.issue]] : []));
  return rows.map((row: LogRow): LogRow =>
    row.target?.kind === "pr" && row.issue === null ? { ...row, issue: issueOfPulls.get(row.target.number) ?? null } : row);
}

export function roleKeyOfRun(run: WorkflowRun): RoleKey | null {
  return ROLES.find((role: Role): boolean => run.path.endsWith(`/${role.workflow}`))?.key ?? null;
}

const CHANGEABLE_WORKFLOWS: readonly string[] = [EngineWorkflow.WORK, EngineWorkflow.TEST, EngineWorkflow.REVIEW];

export function isChangeableRun(run: WorkflowRun): boolean {
  return CHANGEABLE_WORKFLOWS.includes(run.path.slice(run.path.lastIndexOf("/") + 1));
}

export function mapRunsById(runs: WorkflowRun[]): Map<number, WorkflowRun> {
  return new Map(runs.map((run: WorkflowRun): [number, WorkflowRun] => [run.id, run]));
}

export function rowsOfRunsWithoutLog(runs: Iterable<WorkflowRun>, files: readonly LogFile[], mergePeriodic: boolean, issueOfPull: IssueOfPull = (): null => null): LogRow[] {
  const logged: Set<number> = new Set(files.map((file: LogFile): number => file.runId));
  return [...runs].flatMap((run: WorkflowRun): LogRow[] => {
    const role: RoleKey | null = roleKeyOfRun(run);
    if (role === null || logged.has(run.id)) {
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
      issue: baseIssueOf(null, target, issueOfPull),
    }];
  });
}

export function mergeRowsByRun(logRows: readonly LogRow[], runRows: readonly LogRow[]): LogRow[] {
  return [...logRows, ...runRows].toSorted((left: LogRow, right: LogRow): number => right.runId - left.runId);
}

export function isUnreadRow(row: LogRow): boolean {
  return row.started === null && row.state === null && row.target === null;
}

function isRowOfTarget(row: LogRow, key: string): boolean {
  return (row.target !== null && targetKeyOf(row.target) === key) || (row.issue !== null && key === `issue#${row.issue}`);
}

export function filterRowsByTarget(rows: readonly LogRow[], key: string | null): LogRow[] {
  return key === null ? [...rows] : rows.filter((row: LogRow): boolean => isRowOfTarget(row, key));
}

export function rowsMaybeForTarget(rows: readonly LogRow[], key: string | null): LogRow[] {
  return key === null ? [...rows] : rows.filter((row: LogRow): boolean => row.target === null || isRowOfTarget(row, key));
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function dayLabelOf(time: string, now: Date = new Date()): string {
  const date: Date = new Date(time);
  const days: number = Math.round((startOfDay(now) - startOfDay(date)) / DAY_MS);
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
  const unknown: LogRow[] = [];
  for (const row of rows) {
    if (row.started === null) {
      unknown.push(row);
      continue;
    }
    const label: string = dayLabelOf(row.started, now);
    days.set(label, [...(days.get(label) ?? []), row]);
  }
  const result: LogDay[] = [...days].map(([label, dayRows]: [string, LogRow[]]): LogDay => ({ label: label, rows: dayRows }));
  return unknown.length === 0 ? result : [...result, { label: NO_DAY_LABEL, rows: unknown }];
}
