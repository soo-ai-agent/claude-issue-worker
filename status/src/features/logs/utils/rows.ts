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

// 몇 분마다 같은 claude-dispatch 실행 안에서 함께 도는 역할이에요. 이 순서로 보여요
export const PERIODIC_ROLES: readonly RoleKey[] = [RoleKey.DISPATCH, RoleKey.WATCH, RoleKey.CLEANUP];
export const NO_DAY_LABEL: string = "날짜 모름";
const DAY_MS: number = 24 * 60 * 60 * 1000;

export function isPeriodicRole(role: string): boolean {
  return (PERIODIC_ROLES as readonly string[]).includes(role);
}

function stateOfHeader(header: LogHeader | null): LogRunState | null {
  // 머리말은 끝난 뒤에 써서 success·failure·cancelled 중 하나예요
  return header === null || header.status === "" ? null : { status: "completed", conclusion: header.status };
}

/**
 * 로그 파일을 GitHub 실행과 이어 목록의 줄로 만들어요. 머리말을 읽은 로그는 머리말 값이 먼저예요.
 * 같은 PR 로 돈 줄 가운데 하나라도 이슈를 알면 나머지 줄도 그 이슈로 이어요.
 *
 * @param files - 최근 것부터 놓인 로그.
 * @param runs - 실행 id 로 찾는 GitHub 실행.
 * @param headerOf - 읽어 둔 머리말. 아직 안 읽었으면 null.
 * @param mergePeriodic - 참이면 같은 실행의 착수·지켜보기·정리를 한 줄로 묶어요.
 * @param issueOfPull - PR 번호로 이슈 번호를 찾는 함수.
 */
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
    // 다시 돌리는 중인 실행은 앞 시도의 로그만 있어요. 마지막 시도 줄에 머리말의 옛 결과 대신 지금 상태를 보여요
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
      // 묶은 줄은 실행 하나라 GitHub 실행 상태가 먼저예요. 머리말은 역할마다 따로 써요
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

/** 실행을 띄운 워크플로의 역할이에요. 착수 워크플로는 착수·지켜보기·정리가 함께 돌아 착수로 봐요. 엔진 워크플로가 아니면 null 이에요. */
export function roleKeyOfRun(run: WorkflowRun): RoleKey | null {
  return ROLES.find((role: Role): boolean => run.path.endsWith(`/${role.workflow}`))?.key ?? null;
}

// 사람이 다시 돌리거나 취소할 수 있는 실행의 워크플로예요. 일꾼·테스터·리뷰어뿐이에요
const CHANGEABLE_WORKFLOWS: readonly string[] = [EngineWorkflow.WORK, EngineWorkflow.TEST, EngineWorkflow.REVIEW];

/** 일꾼·테스터·리뷰어의 실행인지예요. 이 실행만 목록에서 다시 돌리거나 취소해요. */
export function isChangeableRun(run: WorkflowRun): boolean {
  return CHANGEABLE_WORKFLOWS.includes(run.path.slice(run.path.lastIndexOf("/") + 1));
}

/** 실행 목록을 실행 id 로 찾는 Map 으로 바꿔요. */
export function mapRunsById(runs: WorkflowRun[]): Map<number, WorkflowRun> {
  return new Map(runs.map((run: WorkflowRun): [number, WorkflowRun] => [run.id, run]));
}

/**
 * 로그가 하나도 없는 실행을 목록의 줄로 만들어요. 아직 도는 실행과, 끝났지만 엔진이 로그를 올리지 못한 실행이에요.
 *
 * @param runs - 최근 GitHub 실행.
 * @param files - 역할로 거르지 않은 모든 로그.
 * @param mergePeriodic - 참이면 착수 워크플로의 실행을 「주기 점검」 줄로 봐요.
 * @param issueOfPull - PR 번호로 이슈 번호를 찾는 함수.
 */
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

/** 로그가 있는 줄과 없는 줄을 최근 실행부터 한 목록으로 놓아요. 같은 실행의 줄은 받은 순서 그대로예요. */
export function mergeRowsByRun(logRows: readonly LogRow[], runRows: readonly LogRow[]): LogRow[] {
  return [...logRows, ...runRows].toSorted((left: LogRow, right: LogRow): number => right.runId - left.runId);
}

/** 머리말도 GitHub 실행도 못 찾아 시각·상태·대상을 모두 모르는 줄이에요. 목록은 이런 줄을 한 줄로 접어요. */
export function isUnreadRow(row: LogRow): boolean {
  return row.started === null && row.state === null && row.target === null;
}

/** 줄이 그 대상의 것인지예요. 이슈로 거르면 그 이슈의 PR 로 돈 테스터·리뷰어 줄도 맞아요. */
function isRowOfTarget(row: LogRow, key: string): boolean {
  return (row.target !== null && targetKeyOf(row.target) === key) || (row.issue !== null && key === `issue#${row.issue}`);
}

export function filterRowsByTarget(rows: readonly LogRow[], key: string | null): LogRow[] {
  return key === null ? [...rows] : rows.filter((row: LogRow): boolean => isRowOfTarget(row, key));
}

/**
 * 대상으로 거를 때 머리말을 읽어 볼 줄이에요. 대상이 맞는 줄과 아직 대상을 모르는 줄이에요.
 * 오래된 로그는 GitHub 실행 목록에 없어 머리말을 읽어야 대상을 알아요.
 * 어느 이슈의 PR 인지 모르는 줄은 읽어 보지 않아요. 그 이슈와 상관없는 로그 원문을 모두 내려받게 돼요.
 */
export function rowsMaybeForTarget(rows: readonly LogRow[], key: string | null): LogRow[] {
  return key === null ? [...rows] : rows.filter((row: LogRow): boolean => row.target === null || isRowOfTarget(row, key));
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** 로컬 시각으로 "오늘", "어제", "12월 19일", 다른 해면 "2025년 12월 19일" 이에요. */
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

/** 날짜 제목 아래로 묶어요. 줄 순서는 그대로 두고, 시각을 모르는 줄은 맨 끝 「날짜 모름」에 모아요. */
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
