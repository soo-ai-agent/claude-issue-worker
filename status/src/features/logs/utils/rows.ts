import { RoleKey } from "@/config/engine";
import type { LogDay, LogFile, LogHeader, LogRow, LogRowTarget, LogRunState } from "@/features/logs/types/logs";
import { parseTarget, runKeyOf } from "@/features/logs/utils/logs";
import type { WorkflowRun } from "@/types/github";

// 몇 분마다 같은 claude-dispatch 실행 안에서 함께 도는 역할이에요. 이 순서로 보여요
export const PERIODIC_ROLES: readonly RoleKey[] = [RoleKey.DISPATCH, RoleKey.WATCH, RoleKey.CLEANUP];
export const NO_DAY_LABEL: string = "날짜 모름";
const WORKSPACE_TITLE_PATTERN: RegExp = /^claude-workspace (\S+?)(?:\/(\S+))?$/;
const DAY_MS: number = 24 * 60 * 60 * 1000;

export function isPeriodicRole(role: string): boolean {
  return (PERIODIC_ROLES as readonly string[]).includes(role);
}

/** 실행 이름에서 대상을 읽어요. "… issue #9", "… PR #10", "claude-workspace demo/mxx23uho". */
export function parseRunTarget(title: string): LogRowTarget | null {
  const workspace: RegExpExecArray | null = WORKSPACE_TITLE_PATTERN.exec(title.trim());
  if (workspace !== null) {
    return { kind: "workspace", name: workspace[1], thread: workspace[2] ?? null };
  }
  return parseTarget(title);
}

/** 주소의 ?target= 값이에요. "issue#9", "pr#10", "workspace:demo". */
export function targetKeyOf(target: LogRowTarget): string {
  return target.kind === "workspace" ? `workspace:${target.name}` : `${target.kind}#${target.number}`;
}

export function targetLabelOf(target: LogRowTarget): string {
  if (target.kind === "workspace") {
    return target.name;
  }
  return target.kind === "issue" ? `이슈 #${target.number}` : `PR #${target.number}`;
}

/** ?target= 값을 다시 대상으로 읽어요. 모르는 꼴이면 null 이에요. */
export function parseTargetKey(key: string | null): LogRowTarget | null {
  if (key === null) {
    return null;
  }
  if (key.startsWith("workspace:")) {
    const name: string = key.slice("workspace:".length);
    return name === "" ? null : { kind: "workspace", name: name, thread: null };
  }
  return /^(issue|pr)#\d+$/.test(key) ? parseTarget(key) : null;
}

function stateOfHeader(header: LogHeader | null): LogRunState | null {
  // 머리말은 끝난 뒤에 써서 success·failure·cancelled 중 하나예요
  return header === null || header.status === "" ? null : { status: "completed", conclusion: header.status };
}

/**
 * 로그 파일을 GitHub 실행과 이어 목록의 줄로 만들어요. 머리말을 읽은 로그는 머리말 값이 먼저예요.
 *
 * @param files - 최근 것부터 놓인 로그.
 * @param runs - 실행 id 로 찾는 GitHub 실행.
 * @param headerOf - 읽어 둔 머리말. 아직 안 읽었으면 null.
 * @param mergePeriodic - 참이면 같은 실행의 착수·지켜보기·정리를 한 줄로 묶어요.
 */
export function logRowsOf(
  files: readonly LogFile[],
  runs: ReadonlyMap<number, WorkflowRun>,
  headerOf: (file: LogFile) => LogHeader | null,
  mergePeriodic: boolean,
): LogRow[] {
  const groups: Map<string, LogFile[]> = new Map();
  for (const file of files) {
    const key: string = mergePeriodic && isPeriodicRole(file.role) ? `periodic/${runKeyOf(file)}` : `${file.role}/${runKeyOf(file)}`;
    groups.set(key, [...(groups.get(key) ?? []), file]);
  }
  return [...groups].map(([key, group]: [string, LogFile[]]): LogRow => {
    const isPeriodic: boolean = key.startsWith("periodic/");
    const sorted: LogFile[] = isPeriodic
      ? group.toSorted((a: LogFile, b: LogFile) => PERIODIC_ROLES.indexOf(a.role) - PERIODIC_ROLES.indexOf(b.role))
      : group;
    const headers: LogHeader[] = sorted.flatMap((file: LogFile) => headerOf(file) ?? []);
    const run: WorkflowRun | undefined = runs.get(sorted[0].runId);
    const headerTarget: LogRowTarget | null = headers.map((header: LogHeader) => parseTarget(header.target)).find((target) => target !== null) ?? null;
    return {
      key: key,
      files: sorted,
      isPeriodic: isPeriodic,
      started: headers.find((header: LogHeader) => header.started !== "")?.started ?? run?.run_started_at ?? null,
      // 묶은 줄은 실행 하나라 GitHub 실행 상태가 먼저예요. 머리말은 역할마다 따로 써요
      state: isPeriodic ? run ?? stateOfHeader(headers[0] ?? null) : stateOfHeader(headers[0] ?? null) ?? run ?? null,
      target: headerTarget ?? (run === undefined ? null : parseRunTarget(run.display_title)),
    };
  });
}

/** 머리말도 GitHub 실행도 못 찾아 시각·상태·대상을 모두 모르는 줄이에요. 목록은 이런 줄을 한 줄로 접어요. */
export function isUnreadRow(row: LogRow): boolean {
  return row.started === null && row.state === null && row.target === null;
}

export function filterRowsByTarget(rows: readonly LogRow[], key: string | null): LogRow[] {
  return key === null ? [...rows] : rows.filter((row: LogRow) => row.target !== null && targetKeyOf(row.target) === key);
}

/**
 * 대상으로 거를 때 머리말을 읽어 볼 줄이에요. 대상이 맞는 줄과 아직 대상을 모르는 줄이에요.
 * 오래된 로그는 GitHub 실행 목록에 없어 머리말을 읽어야 대상을 알아요.
 */
export function rowsMaybeForTarget(rows: readonly LogRow[], key: string | null): LogRow[] {
  return key === null ? [...rows] : rows.filter((row: LogRow) => row.target === null || targetKeyOf(row.target) === key);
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
