import type { LogDay } from "@/features/logs/utils/rows";
import { expect, test } from "vitest";

import { RoleKey } from "@/config/engine";

import { NO_DAY_LABEL, getDayLabel, filterRowsByTarget, groupRowsByDay, isUnreadRow, makeLogRows, mergeRowsByTime, pickRowsToRead, makeRowsWithoutLog } from "./rows";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogRow } from "@/features/logs/types/log-row";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { LogTarget } from "@/features/logs/types/log-target";
import type { WorkspaceTarget } from "@/features/logs/types/workspace-target";
import type { LogFile } from "@/types/log-file";
import type { WorkflowRun } from "@/types/github/workflow-run";

function file(role: RoleKey, runId: number): LogFile {
  return { role, runId, attempt: 1, hasJsonl: false, logBytes: 1 };
}

function run(id: number, title: string, started: string, conclusion: string | null = "success"): WorkflowRun {
  return {
    id,
    name: "",
    path: "",
    display_title: title,
    status: conclusion === null ? "in_progress" : "completed",
    conclusion,
    run_started_at: started,
    updated_at: started,
    html_url: "",
  };
}

test("로그를 실행과 잇고, 머리말이 있으면 머리말이 먼저다", (): void => {
  const runs: Map<number, WorkflowRun> = new Map([
    [2, run(2, "claude-work code issue #9", "2026-12-21T01:00:00Z")],
    [3, run(3, "claude-workspace demo/t1", "2026-12-20T01:00:00Z", null)],
  ]);
  const header: LogHeader = {
    role: "work",
    runId: 2,
    attempt: 1,
    target: "issue#5",
    issue: null,
    status: "failure",
    started: "2026-12-21T00:59:00Z",
    finished: "",
    doneText: null,
  };
  const rows: LogRow[] = makeLogRows([file(RoleKey.WORK, 3), file(RoleKey.WORK, 2), file(RoleKey.TEST, 1)], runs, (found: LogFile): LogHeader | null => (found.runId === 2 ? header : null), true);
  expect(rows.map((row: LogRow): (string | LogRowTarget | null)[] => [row.target, row.started, row.state?.conclusion ?? null])).toEqual([
    [{ kind: "workspace", name: "demo", thread: "t1" }, "2026-12-20T01:00:00Z", null],
    [{ kind: "issue", number: 5 }, "2026-12-21T00:59:00Z", "failure"],
    [null, null, null],
  ]);
  expect(filterRowsByTarget(rows, "workspace:demo").length).toBe(1);
  expect(filterRowsByTarget(rows, null).length).toBe(3);
});

test("주기 점검은 같은 실행이면 한 줄로 묶고, 묶지 않으면 따로 둔다", (): void => {
  const files: LogFile[] = [file(RoleKey.CLEANUP, 7), file(RoleKey.DISPATCH, 7), file(RoleKey.WORK, 6), file(RoleKey.WATCH, 7)];
  const runs: Map<number, WorkflowRun> = new Map([[7, run(7, "claude-dispatch", "2026-12-21T01:00:00Z")]]);
  const merged: LogRow[] = makeLogRows(files, runs, (): null => null, true);
  expect(merged.length).toBe(2);
  expect(merged[0].isPeriodic).toBe(true);
  expect(merged[0].files.map((found: LogFile): RoleKey => found.role)).toEqual([RoleKey.DISPATCH, RoleKey.WATCH, RoleKey.CLEANUP]);
  expect(merged[0].state?.conclusion).toBe("success");
  expect(makeLogRows(files, runs, (): null => null, false).length).toBe(4);
});

test("로컬 날짜로 오늘·어제·날짜를 쓰고, 시각 모르는 줄은 끝에 모은다", (): void => {
  const now: Date = new Date(2026, 11, 21, 10, 0);
  expect(getDayLabel(new Date(2026, 11, 21, 0, 5).toISOString(), now)).toBe("오늘");
  expect(getDayLabel(new Date(2026, 11, 20, 23, 59).toISOString(), now)).toBe("어제");
  expect(getDayLabel(new Date(2026, 11, 19, 12, 0).toISOString(), now)).toBe("12월 19일");
  expect(getDayLabel(new Date(2025, 11, 19, 12, 0).toISOString(), now)).toBe("2025년 12월 19일");
  const row = (key: string, started: string | null): LogRow => ({
    key,
    runId: 0,
    role: RoleKey.WORK,
    files: [],
    run: null,
    isLatestAttempt: true,
    isPeriodic: false,
    started,
    state: null,
    target: null,
    issue: null,
  });
  const days: LogDay[] = groupRowsByDay(
    [row("a", new Date(2026, 11, 21, 9).toISOString()), row("b", null), row("c", new Date(2026, 11, 20, 9).toISOString()), row("d", new Date(2026, 11, 21, 8).toISOString())],
    now,
  );
  expect(days.map((day: LogDay): (string | string[])[] => [day.label, day.rows.map((found: LogRow): string => found.key)])).toEqual([
    ["오늘", ["a", "d"]],
    ["어제", ["c"]],
    [NO_DAY_LABEL, ["b"]],
  ]);
});

test("대상으로 거를 때 대상을 모르는 줄도 읽어 볼 줄에 넣는다", (): void => {
  const runs: Map<number, WorkflowRun> = new Map<number, WorkflowRun>([
    [1, run(1, "claude-work code issue #9", "2026-12-20T01:00:00Z")],
    [2, run(2, "claude-work code issue #8", "2026-12-20T02:00:00Z")],
  ]);
  const rows: LogRow[] = makeLogRows([file(RoleKey.WORK, 1), file(RoleKey.WORK, 2), file(RoleKey.WORK, 3)], runs, (): null => null, false);
  expect(pickRowsToRead(rows, "issue#9").map((row: LogRow): number => row.files[0].runId)).toEqual([1, 3]);
  expect(pickRowsToRead(rows, null)).toHaveLength(3);
  expect(rows.map(isUnreadRow)).toEqual([false, false, true]);
});

function header(target: string | null, issue: number | null): LogHeader {
  return {
    role: "test",
    runId: 1,
    attempt: 1,
    target,
    issue,
    status: "success",
    started: "",
    finished: "",
    doneText: null,
  };
}

test("이슈로 거르면 그 이슈의 PR 로 돈 테스터와 리뷰어 줄도 함께 보인다", (): void => {
  const runs: Map<number, WorkflowRun> = new Map<number, WorkflowRun>([
    [1, run(1, "claude-work code issue #17", "2026-12-20T01:00:00Z")],
    [2, run(2, "claude-test PR #18", "2026-12-20T02:00:00Z")],
    [3, run(3, "claude-review PR #18", "2026-12-20T03:00:00Z")],
    [4, run(4, "claude-review PR #14", "2026-12-20T04:00:00Z")],
    [5, run(5, "claude-review PR #16", "2026-12-20T05:00:00Z")],
  ]);
  const files: LogFile[] = [file(RoleKey.WORK, 1), file(RoleKey.TEST, 2), file(RoleKey.REVIEW, 3), file(RoleKey.REVIEW, 4), file(RoleKey.REVIEW, 5)];
  const headers: Map<number, LogHeader> = new Map<number, LogHeader>([
    [2, header("pr#18", 17)],
    [4, header("pr#14", null)],
  ]);
  const rows: LogRow[] = makeLogRows(
    files,
    runs,
    (found: LogFile): LogHeader | null => headers.get(found.runId) ?? null,
    false,
    (pullNumber: number): number | null => (pullNumber === 18 && 17) || null,
  );
  expect(rows.map((row: LogRow): number | null => row.issue)).toEqual([17, 17, 17, null, null]);
  expect(filterRowsByTarget(rows, "issue#17").map((row: LogRow): number => row.files[0].runId)).toEqual([1, 2, 3]);
  expect(filterRowsByTarget(rows, "pr#18").map((row: LogRow): number => row.files[0].runId)).toEqual([2, 3]);
  expect(pickRowsToRead(rows, "issue#17").map((row: LogRow): number => row.files[0].runId)).toEqual([1, 2, 3]);
  expect(pickRowsToRead(rows, "pr#18").map((row: LogRow): number => row.files[0].runId)).toEqual([2, 3]);
});

test("같은 PR 로 돈 줄 하나만 이슈를 알아도 그 PR 의 나머지 줄이 이어진다", (): void => {
  const runs: Map<number, WorkflowRun> = new Map([1, 2, 3].map((id: number): [number, WorkflowRun] => [id, run(id, `claude-review PR #${id === 3 ? 31 : 30}`, "2026-12-20T01:00:00Z")]));
  const rows: LogRow[] = makeLogRows(
    [file(RoleKey.REVIEW, 1), file(RoleKey.REVIEW, 2), file(RoleKey.REVIEW, 3)],
    runs,
    (found: LogFile): LogHeader | null => (found.runId === 1 ? header("pr#30", 17) : null),
    false,
  );
  expect(rows.map((row: LogRow): number | null => row.issue)).toEqual([17, 17, null]);
});

test("이슈와 PR 의 번호가 같아도 거르기가 섞이지 않는다", (): void => {
  const runs: Map<number, WorkflowRun> = new Map<number, WorkflowRun>([
    [1, run(1, "claude-work code issue #14", "2026-12-20T01:00:00Z")],
    [2, run(2, "claude-test PR #15", "2026-12-20T02:00:00Z")],
    [3, run(3, "claude-test PR #14", "2026-12-20T03:00:00Z")],
  ]);
  const issueByPull: Map<number, number> = new Map<number, number>([
    [15, 14],
    [14, 13],
  ]);
  const rows: LogRow[] = makeLogRows(
    [file(RoleKey.WORK, 1), file(RoleKey.TEST, 2), file(RoleKey.TEST, 3)],
    runs,
    (): null => null,
    false,
    (pullNumber: number): number | null => issueByPull.get(pullNumber) ?? null,
  );
  expect(filterRowsByTarget(rows, "issue#14").map((row: LogRow): number => row.files[0].runId)).toEqual([1, 2]);
  expect(filterRowsByTarget(rows, "pr#14").map((row: LogRow): number => row.files[0].runId)).toEqual([3]);
});

test("로그가 없는 실행도 줄이 되고, 최근 실행부터 로그 줄과 섞인다", (): void => {
  const workRun = (id: number, status: string): WorkflowRun => ({
    ...run(id, `claude-work issue #${id}`, "2026-12-20T01:00:00Z", status === "completed" ? "failure" : null),
    status,
    path: ".github/workflows/claude-work.yml",
  });
  const runs: WorkflowRun[] = [
    workRun(5, "in_progress"),
    workRun(4, "completed"),
    workRun(3, "completed"),
    { ...workRun(2, "completed"), path: ".github/workflows/claude-dispatch.yml" },
    { ...workRun(1, "completed"), path: ".github/workflows/ci.yml" },
  ];
  const files: LogFile[] = [file(RoleKey.WORK, 4)];
  const runRows: LogRow[] = makeRowsWithoutLog(runs, files, true);
  expect(
    runRows.map((row: LogRow): (string | number | boolean | LogTarget | WorkspaceTarget | null | undefined)[] => [
      row.runId,
      row.role,
      row.isPeriodic,
      row.state?.status,
      row.target,
      row.files.length,
    ]),
  ).toEqual([
    [5, RoleKey.WORK, false, "in_progress", { kind: "issue", number: 5 }, 0],
    [3, RoleKey.WORK, false, "completed", { kind: "issue", number: 3 }, 0],
    [2, RoleKey.DISPATCH, true, "completed", { kind: "issue", number: 2 }, 0],
  ]);
  expect(makeRowsWithoutLog(runs, files, false)[2].isPeriodic).toBe(false);

  const logRows: LogRow[] = makeLogRows(files, new Map(runs.map((found: WorkflowRun): [number, WorkflowRun] => [found.id, found])), (): null => null, true);
  expect(mergeRowsByTime(logRows, runRows).map((row: LogRow): string => row.key)).toEqual(["run/5", "work/4-1", "run/3", "run/2"]);
});

test("오늘 다시 돌린 옛 실행은 어제 돈 새 실행보다 위에 온다", (): void => {
  const now: Date = new Date(2026, 11, 21, 10, 0);
  const runs: Map<number, WorkflowRun> = new Map([
    [100, run(100, "claude-work issue #1", new Date(2026, 11, 20, 9).toISOString())],
    [90, run(90, "claude-work issue #2", new Date(2026, 11, 21, 9).toISOString())],
  ]);
  const files: LogFile[] = [file(RoleKey.WORK, 110), file(RoleKey.WORK, 100), file(RoleKey.WORK, 90)];
  const rows: LogRow[] = mergeRowsByTime(
    makeLogRows(files, runs, (): null => null, true),
    [],
  );
  expect(groupRowsByDay(rows, now).map((day: LogDay): string => day.label)).toEqual(["오늘", "어제", NO_DAY_LABEL]);
  expect(rows.map((row: LogRow): number => row.runId)).toEqual([90, 100, 110]);
});

test("다시 돌리는 중인 실행은 마지막 시도 줄에만 지금 상태를 보인다", (): void => {
  const rerun: WorkflowRun = {
    ...run(7, "claude-test PR #10", "2026-12-20T01:00:00Z", null),
    status: "in_progress",
  };
  const done: LogHeader = {
    role: "test",
    runId: 7,
    attempt: 1,
    target: "pr#10",
    issue: null,
    status: "failure",
    started: "2026-12-20T00:00:00Z",
    finished: "",
    doneText: null,
  };
  const files: LogFile[] = [{ ...file(RoleKey.TEST, 7), attempt: 2 }, file(RoleKey.TEST, 7)];
  const rows: LogRow[] = makeLogRows(files, new Map([[7, rerun]]), (): LogHeader => done, false);

  expect(rows.map((row: LogRow): (string | boolean | null | undefined)[] => [row.isLatestAttempt, row.state?.status, row.state?.conclusion])).toEqual([
    [true, "in_progress", null],
    [false, "completed", "failure"],
  ]);
});
