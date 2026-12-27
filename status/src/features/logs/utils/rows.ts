// 로그 목록의 줄을 만든다. 한 줄은 실행 한 번이고, 로그 파일과 GitHub 의 실행 기록을 합쳐 만든다
import { EngineWorkflow, ROLES, RoleKey } from "@/config/engine";
import { findBaseIssue } from "@/features/logs/utils/base-issue";
import { getTargetKey, parseRunTarget } from "@/features/logs/utils/log-target";
import { makeLatestLogMap, parseTarget } from "@/features/logs/utils/logs";
import { getRunKey } from "@/utils/log-file";
import type {
  IssueOfPull,
  LogHeader,
  LogRow,
  LogRowTarget,
  LogRunState,
} from "@/features/logs/types";
import type { WorkflowRun } from "@/types/github";
import type { LogFile } from "@/types/shared";

// 사람이 부르지 않아도 주기마다 도는 역할. 화면에서는 「주기 점검」이라고 부른다
const PERIODIC_ROLES: string[] = [RoleKey.DISPATCH, RoleKey.WATCH, RoleKey.CLEANUP];
// 화면에서 다시 돌리거나 취소할 수 있는 실행
const CHANGEABLE_WORKFLOWS: string[] = [
  EngineWorkflow.WORK,
  EngineWorkflow.TEST,
  EngineWorkflow.REVIEW,
];
export const NO_DAY_LABEL = "날짜 모름";
const DAY_MS = 24 * 60 * 60 * 1000;

export function isPeriodicRole(role: string): boolean {
  return PERIODIC_ROLES.includes(role);
}

export function isChangeableRun(run: WorkflowRun): boolean {
  const fileName = run.path.slice(run.path.lastIndexOf("/") + 1);
  return CHANGEABLE_WORKFLOWS.includes(fileName);
}

// 실행 번호로 실행을 찾는 표
export function makeRunMap(runs: WorkflowRun[]): Map<number, WorkflowRun> {
  const runById = new Map<number, WorkflowRun>();
  for (const run of runs) {
    runById.set(run.id, run);
  }
  return runById;
}

// 로그가 있는 실행의 줄. mergePeriodic 이면 한 실행에서 함께 돈 착수, 지켜보기, 정리를 한 줄로 묶는다
export function makeLogRows(
  files: LogFile[],
  runs: Map<number, WorkflowRun>,
  findHeader: (file: LogFile) => LogHeader | null,
  mergePeriodic: boolean,
  findIssueOfPull: IssueOfPull = () => null,
): LogRow[] {
  const latestLogs = makeLatestLogMap(files);
  const rows: LogRow[] = [];
  for (const [key, group] of groupFilesByRun(files, mergePeriodic)) {
    const rowFiles = sortByPeriodicRole(group);
    const { role, runId, attempt } = rowFiles[0];
    const run = runs.get(runId) ?? null;
    const headers = rowFiles.map((file) => findHeader(file)).filter((header) => header !== null);
    const headerWithStart = headers.find((header) => header.started !== "");
    const headerWithIssue = headers.find((header) => header.issue !== null) ?? null;
    const target = findRowTarget(headers, run);
    const isPeriodic = mergePeriodic && isPeriodicRole(role);
    const isLatestAttempt = latestLogs.get(runId)?.attempt === attempt;

    const headerState = findHeaderState(headers);
    // 다시 돌리는 실행은 끝날 때까지 앞 시도의 로그만 있어 GitHub 의 지금 상태를 쓴다
    const isRerunning = run !== null && run.status !== "completed" && isLatestAttempt;
    const shouldUseRunState = isPeriodic || isRerunning;

    rows.push({
      key,
      runId,
      role,
      files: rowFiles,
      run,
      isLatestAttempt,
      isPeriodic,
      started: headerWithStart?.started ?? run?.run_started_at ?? null,
      state: shouldUseRunState ? (run ?? headerState) : (headerState ?? run),
      target,
      issue: findBaseIssue(headerWithIssue, target, findIssueOfPull),
    });
  }
  return fillIssueByPull(rows);
}

function groupFilesByRun(files: LogFile[], mergePeriodic: boolean): Map<string, LogFile[]> {
  const groups = new Map<string, LogFile[]>();
  for (const file of files) {
    const groupName = mergePeriodic && isPeriodicRole(file.role) ? "periodic" : file.role;
    const key = `${groupName}/${getRunKey(file)}`;
    const group = groups.get(key) ?? [];
    groups.set(key, [...group, file]);
  }
  return groups;
}

function sortByPeriodicRole(files: LogFile[]): LogFile[] {
  return files.toSorted(
    (left, right) => PERIODIC_ROLES.indexOf(left.role) - PERIODIC_ROLES.indexOf(right.role),
  );
}

function findRowTarget(headers: LogHeader[], run: WorkflowRun | null): LogRowTarget | null {
  for (const header of headers) {
    const target = parseTarget(header.target);
    if (target !== null) {
      return target;
    }
  }
  return run === null ? null : parseRunTarget(run.display_title);
}

function findHeaderState(headers: LogHeader[]): LogRunState | null {
  if (headers.length === 0 || headers[0].status === "") {
    return null;
  }
  return { status: "completed", conclusion: headers[0].status };
}

// 같은 PR 로 돈 줄 가운데 하나라도 이슈를 알면 나머지 줄에도 그 이슈를 적는다
function fillIssueByPull(rows: LogRow[]): LogRow[] {
  const issueByPull = new Map<number, number>();
  for (const row of rows) {
    if (row.target?.kind === "pr" && row.issue !== null) {
      issueByPull.set(row.target.number, row.issue);
    }
  }
  return rows.map((row) => {
    if (row.target?.kind !== "pr" || row.issue !== null) {
      return row;
    }
    return { ...row, issue: issueByPull.get(row.target.number) ?? null };
  });
}

// 아직 로그가 올라오지 않은 실행의 줄
export function makeRowsWithoutLog(
  runs: Iterable<WorkflowRun>,
  files: LogFile[],
  mergePeriodic: boolean,
  findIssueOfPull: IssueOfPull = () => null,
): LogRow[] {
  const loggedRunIds = new Set(files.map((file) => file.runId));
  const rows: LogRow[] = [];
  for (const run of runs) {
    const role = ROLES.find((found) => run.path.endsWith(`/${found.workflow}`));
    if (role === undefined || loggedRunIds.has(run.id)) {
      continue;
    }
    const target = parseRunTarget(run.display_title);
    rows.push({
      key: `run/${run.id}`,
      runId: run.id,
      role: role.key,
      files: [],
      run,
      isLatestAttempt: true,
      isPeriodic: mergePeriodic && isPeriodicRole(role.key),
      started: run.run_started_at,
      state: run,
      target,
      issue: findBaseIssue(null, target, findIssueOfPull),
    });
  }
  return rows;
}

// 번호가 큰 실행이 나중에 돈 실행이라 위로 온다
export function mergeRowsByRun(logRows: LogRow[], runRows: LogRow[]): LogRow[] {
  return [...logRows, ...runRows].toSorted((left, right) => right.runId - left.runId);
}

export function isUnreadRow(row: LogRow): boolean {
  return row.started === null && row.state === null && row.target === null;
}

export function filterRowsByTarget(rows: LogRow[], targetKey: string | null): LogRow[] {
  if (targetKey === null) {
    return rows;
  }
  return rows.filter((row) => isRowOfTarget(row, targetKey));
}

// 로그를 읽어 볼 줄. 대상을 모르는 줄은 읽어 봐야 그 대상의 줄인지 알 수 있어 함께 넣는다
export function pickRowsToRead(rows: LogRow[], targetKey: string | null): LogRow[] {
  if (targetKey === null) {
    return rows;
  }
  return rows.filter((row) => row.target === null || isRowOfTarget(row, targetKey));
}

function isRowOfTarget(row: LogRow, targetKey: string): boolean {
  if (row.target !== null && getTargetKey(row.target) === targetKey) {
    return true;
  }
  return row.issue !== null && targetKey === `issue#${row.issue}`;
}

interface LogDay {
  label: string;
  rows: LogRow[];
}

// 「오늘」, 「어제」처럼 날짜마다 묶고, 시각을 모르는 줄은 끝에 모은다
export function groupRowsByDay(rows: LogRow[], now: Date = new Date()): LogDay[] {
  const rowsByLabel = new Map<string, LogRow[]>();
  const noTimeRows: LogRow[] = [];
  for (const row of rows) {
    if (row.started === null) {
      noTimeRows.push(row);
      continue;
    }
    const label = getDayLabel(row.started, now);
    const dayRows = rowsByLabel.get(label) ?? [];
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
  const date = new Date(time);
  const daysAgo = Math.round((getDayStart(now) - getDayStart(date)) / DAY_MS);
  if (daysAgo === 0) {
    return "오늘";
  }
  if (daysAgo === 1) {
    return "어제";
  }
  const dayText = `${date.getMonth() + 1}월 ${date.getDate()}일`;
  if (date.getFullYear() === now.getFullYear()) {
    return dayText;
  }
  return `${date.getFullYear()}년 ${dayText}`;
}

function getDayStart(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}
