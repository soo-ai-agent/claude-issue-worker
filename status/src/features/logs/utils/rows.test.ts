import { expect, test } from "vitest";

import { RoleKey } from "@/config/engine";
import type { LogFile, LogHeader, LogRow } from "@/features/logs/types/logs";
import type { WorkflowRun } from "@/types/github";

import {
  NO_DAY_LABEL, dayLabelOf, filterRowsByTarget, groupRowsByDay, isUnreadRow, logRowsOf, parseRunTarget, parseTargetKey, rowsMaybeForTarget, targetKeyOf, targetLabelOf,
} from "./rows";

function file(role: RoleKey, runId: number): LogFile {
  return { role: role, runId: runId, attempt: 1, hasJsonl: false, size: 1 };
}

function run(id: number, title: string, started: string, conclusion: string | null = "success"): WorkflowRun {
  return {
    id: id, name: "", path: "", display_title: title, status: conclusion === null ? "in_progress" : "completed",
    conclusion: conclusion, run_started_at: started, updated_at: started, html_url: "",
  };
}

test("실행 이름에서 대상을 읽는다", () => {
  expect(parseRunTarget("claude-work code issue #9")).toEqual({ kind: "issue", number: 9 });
  expect(parseRunTarget("claude-test PR #10")).toEqual({ kind: "pr", number: 10 });
  expect(parseRunTarget("claude-workspace demo/mxx23uho")).toEqual({ kind: "workspace", name: "demo", thread: "mxx23uho" });
  expect(parseRunTarget("claude-workspace demo")).toEqual({ kind: "workspace", name: "demo", thread: null });
  expect(parseRunTarget("claude-dispatch")).toBeNull();
});

test("대상 키를 만들고 다시 읽는다", () => {
  expect(targetKeyOf({ kind: "issue", number: 9 })).toBe("issue#9");
  expect(targetKeyOf({ kind: "workspace", name: "demo", thread: "t" })).toBe("workspace:demo");
  expect(parseTargetKey("pr#10")).toEqual({ kind: "pr", number: 10 });
  expect(parseTargetKey("workspace:demo")).toEqual({ kind: "workspace", name: "demo", thread: null });
  expect(parseTargetKey("nope")).toBeNull();
  expect(parseTargetKey(null)).toBeNull();
  expect(targetLabelOf({ kind: "issue", number: 9 })).toBe("이슈 #9");
  expect(targetLabelOf({ kind: "pr", number: 10 })).toBe("PR #10");
});

test("로그를 실행과 잇고, 머리말이 있으면 머리말이 먼저다", () => {
  const runs = new Map([
    [2, run(2, "claude-work code issue #9", "2026-12-21T01:00:00Z")],
    [3, run(3, "claude-workspace demo/t1", "2026-12-20T01:00:00Z", null)],
  ]);
  const header: LogHeader = {
    role: "work", runId: 2, attempt: 1, target: "issue#5", status: "failure", started: "2026-12-21T00:59:00Z", finished: "",
  };
  const rows: LogRow[] = logRowsOf(
    [file(RoleKey.WORK, 3), file(RoleKey.WORK, 2), file(RoleKey.TEST, 1)],
    runs,
    (found: LogFile) => (found.runId === 2 ? header : null),
    true,
  );
  expect(rows.map((row) => [row.target, row.started, row.state?.conclusion ?? null])).toEqual([
    [{ kind: "workspace", name: "demo", thread: "t1" }, "2026-12-20T01:00:00Z", null],
    [{ kind: "issue", number: 5 }, "2026-12-21T00:59:00Z", "failure"],
    [null, null, null],
  ]);
  expect(filterRowsByTarget(rows, "workspace:demo").length).toBe(1);
  expect(filterRowsByTarget(rows, null).length).toBe(3);
});

test("주기 점검은 같은 실행이면 한 줄로 묶고, 묶지 않으면 따로 둔다", () => {
  const files: LogFile[] = [file(RoleKey.CLEANUP, 7), file(RoleKey.DISPATCH, 7), file(RoleKey.WORK, 6), file(RoleKey.WATCH, 7)];
  const runs = new Map([[7, run(7, "claude-dispatch", "2026-12-21T01:00:00Z")]]);
  const merged: LogRow[] = logRowsOf(files, runs, () => null, true);
  expect(merged.length).toBe(2);
  expect(merged[0].isPeriodic).toBe(true);
  expect(merged[0].files.map((found) => found.role)).toEqual([RoleKey.DISPATCH, RoleKey.WATCH, RoleKey.CLEANUP]);
  expect(merged[0].state?.conclusion).toBe("success");
  expect(logRowsOf(files, runs, () => null, false).length).toBe(4);
});

test("로컬 날짜로 오늘·어제·날짜를 쓰고, 시각 모르는 줄은 끝에 모은다", () => {
  const now: Date = new Date(2026, 11, 21, 10, 0);
  expect(dayLabelOf(new Date(2026, 11, 21, 0, 5).toISOString(), now)).toBe("오늘");
  expect(dayLabelOf(new Date(2026, 11, 20, 23, 59).toISOString(), now)).toBe("어제");
  expect(dayLabelOf(new Date(2026, 11, 19, 12, 0).toISOString(), now)).toBe("12월 19일");
  expect(dayLabelOf(new Date(2025, 11, 19, 12, 0).toISOString(), now)).toBe("2025년 12월 19일");
  const row = (key: string, started: string | null): LogRow => ({ key: key, files: [], isPeriodic: false, started: started, state: null, target: null });
  const days = groupRowsByDay([
    row("a", new Date(2026, 11, 21, 9).toISOString()),
    row("b", null),
    row("c", new Date(2026, 11, 20, 9).toISOString()),
    row("d", new Date(2026, 11, 21, 8).toISOString()),
  ], now);
  expect(days.map((day) => [day.label, day.rows.map((found) => found.key)])).toEqual([
    ["오늘", ["a", "d"]], ["어제", ["c"]], [NO_DAY_LABEL, ["b"]],
  ]);
});

test("대상으로 거를 때 대상을 모르는 줄도 읽어 볼 줄에 넣는다", () => {
  const runs: Map<number, WorkflowRun> = new Map([
    [1, run(1, "claude-work code issue #9", "2026-12-20T01:00:00Z")],
    [2, run(2, "claude-work code issue #8", "2026-12-20T02:00:00Z")],
  ]);
  const rows: LogRow[] = logRowsOf([file(RoleKey.WORK, 1), file(RoleKey.WORK, 2), file(RoleKey.WORK, 3)], runs, () => null, false);
  expect(rowsMaybeForTarget(rows, "issue#9").map((row: LogRow) => row.files[0].runId)).toEqual([1, 3]);
  expect(rowsMaybeForTarget(rows, null)).toHaveLength(3);
  expect(rows.map(isUnreadRow)).toEqual([false, false, true]);
});
