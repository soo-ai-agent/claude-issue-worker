import { expect, test } from "vitest";

import { issueNumberOfBranch } from "@/config/dashboard";
import { RoleKey } from "@/config/engine";
import type { LogFile, LogHeader, LogRow } from "@/features/logs/types/logs";
import type { PullRequest, WorkflowRun } from "@/types/github";

import {
  NO_DAY_LABEL, baseIssueOf, createdPullOf, dayLabelOf, issueOfPullIn, filterRowsByTarget, groupRowsByDay, isUnreadRow, logRowsOf, mergeRowsByRun, parseRunTarget, parseTargetKey,
  rowsMaybeForTarget, rowsOfRunsWithoutLog, targetKeyOf, targetLabelOf,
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
    role: "work", runId: 2, attempt: 1, target: "issue#5", issue: null, status: "failure", started: "2026-12-21T00:59:00Z", finished: "", did: null,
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
  const row = (key: string, started: string | null): LogRow => ({
    key: key, runId: 0, role: RoleKey.WORK, files: [], run: null, isLatestAttempt: true, isPeriodic: false, started: started, state: null, target: null, issue: null,
  });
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

function header(target: string | null, issue: number | null): LogHeader {
  return { role: "test", runId: 1, attempt: 1, target: target, issue: issue, status: "success", started: "", finished: "", did: null };
}

test("기반 이슈는 이슈 대상, 보드의 PR, 머리말 issue 순서로 정한다", () => {
  const pull = (number: number, ref: string, repository: string = "o/r"): PullRequest =>
    ({ number: number, head: { ref: ref, repo: { full_name: repository } } }) as PullRequest;
  const issueOfPull = issueOfPullIn([pull(18, "claude/issue-17"), pull(20, "feature/x"), pull(21, "claude/issue-5", "stranger/r")], "O/r");
  // 머리말의 issue 가 대상이나 보드와 어긋나면 대상과 보드를 믿는다
  expect(baseIssueOf(header("pr#18", 3), { kind: "pr", number: 18 }, issueOfPull)).toBe(17);
  expect(baseIssueOf(header("issue#5", 9), { kind: "issue", number: 5 }, issueOfPull)).toBe(5);
  expect(baseIssueOf(header("pr#99", 3), { kind: "pr", number: 99 }, issueOfPull)).toBe(3);
  // 포크의 브랜치 이름은 남이 정한다
  expect(baseIssueOf(null, { kind: "pr", number: 21 }, issueOfPull)).toBeNull();
  // 머리말이 없는 옛 로그도 보드의 열린 PR 로 이어진다
  expect(baseIssueOf(null, { kind: "pr", number: 18 }, issueOfPull)).toBe(17);
  expect(baseIssueOf(null, { kind: "pr", number: 20 }, issueOfPull)).toBeNull();
  expect(baseIssueOf(null, { kind: "pr", number: 99 }, issueOfPull)).toBeNull();
  expect(baseIssueOf(null, { kind: "workspace", name: "demo", thread: null }, issueOfPull)).toBeNull();
  expect(baseIssueOf(null, null, issueOfPull)).toBeNull();
});

test("이슈로 거르면 그 이슈의 PR 로 돈 테스터와 리뷰어 줄도 함께 보인다", () => {
  const runs: Map<number, WorkflowRun> = new Map([
    [1, run(1, "claude-work code issue #17", "2026-12-20T01:00:00Z")],
    [2, run(2, "claude-test PR #18", "2026-12-20T02:00:00Z")],
    [3, run(3, "claude-review PR #18", "2026-12-20T03:00:00Z")],
    [4, run(4, "claude-review PR #14", "2026-12-20T04:00:00Z")],
    [5, run(5, "claude-review PR #16", "2026-12-20T05:00:00Z")],
  ]);
  const files: LogFile[] = [file(RoleKey.WORK, 1), file(RoleKey.TEST, 2), file(RoleKey.REVIEW, 3), file(RoleKey.REVIEW, 4), file(RoleKey.REVIEW, 5)];
  // 2 는 머리말의 issue= 로, 3 은 보드의 PR 로 잇는다. 4 는 머리말을 읽고도 모르고, 5 는 아직 안 읽었다
  const headerOf = (found: LogFile): LogHeader | null => (found.runId === 2 ? header("pr#18", 17) : found.runId === 4 ? header("pr#14", null) : null);
  const rows: LogRow[] = logRowsOf(files, runs, headerOf, false, (pullNumber: number) => (pullNumber === 18 && 17) || null);
  expect(rows.map((row: LogRow) => row.issue)).toEqual([17, 17, 17, null, null]);
  expect(filterRowsByTarget(rows, "issue#17").map((row: LogRow) => row.files[0].runId)).toEqual([1, 2, 3]);
  expect(filterRowsByTarget(rows, "pr#18").map((row: LogRow) => row.files[0].runId)).toEqual([2, 3]);
  // 어느 이슈의 PR 인지 모르는 줄은 읽어 보지 않는다. 상관없는 로그 원문을 내려받게 된다
  expect(rowsMaybeForTarget(rows, "issue#17").map((row: LogRow) => row.files[0].runId)).toEqual([1, 2, 3]);
  expect(rowsMaybeForTarget(rows, "pr#18").map((row: LogRow) => row.files[0].runId)).toEqual([2, 3]);
});

test("같은 PR 로 돈 줄 하나만 이슈를 알아도 그 PR 의 나머지 줄이 이어진다", () => {
  const runs: Map<number, WorkflowRun> = new Map([1, 2, 3].map((id: number) => [id, run(id, `claude-review PR #${id === 3 ? 31 : 30}`, "2026-12-20T01:00:00Z")]));
  // 머리말은 맨 위 줄만 읽었다(요약 훅은 앞쪽 줄만 읽는다)
  const rows: LogRow[] = logRowsOf(
    [file(RoleKey.REVIEW, 1), file(RoleKey.REVIEW, 2), file(RoleKey.REVIEW, 3)],
    runs,
    (found: LogFile) => (found.runId === 1 ? header("pr#30", 17) : null),
    false,
  );
  expect(rows.map((row: LogRow) => row.issue)).toEqual([17, 17, null]);
});

test("이슈와 PR 의 번호가 같아도 거르기가 섞이지 않는다", () => {
  const runs: Map<number, WorkflowRun> = new Map([
    [1, run(1, "claude-work code issue #14", "2026-12-20T01:00:00Z")],
    [2, run(2, "claude-test PR #15", "2026-12-20T02:00:00Z")],
    [3, run(3, "claude-test PR #14", "2026-12-20T03:00:00Z")],
  ]);
  const rows: LogRow[] = logRowsOf(
    [file(RoleKey.WORK, 1), file(RoleKey.TEST, 2), file(RoleKey.TEST, 3)], runs, () => null, false,
    (pullNumber: number) => (pullNumber === 15 ? 14 : pullNumber === 14 ? 13 : null),
  );
  expect(filterRowsByTarget(rows, "issue#14").map((row: LogRow) => row.files[0].runId)).toEqual([1, 2]);
  expect(filterRowsByTarget(rows, "pr#14").map((row: LogRow) => row.files[0].runId)).toEqual([3]);
});

test("일꾼 브랜치와 일꾼 로그의 PR 생성 줄에서 이슈 번호를 읽는다", () => {
  expect(["claude/issue-17", "claude/issue-0", "claude/issue-007", "claude/issue-5abc", "x/claude/issue-5", "claude/issue-99999999999999999999999"]
    .map(issueNumberOfBranch)).toEqual([17, null, null, null, null, null]);
  expect(createdPullOf("# claude-log role=work\n준비\nPR #18 생성됨 (claude/issue-17 → main)\n끝")).toEqual({ pull: 18, issue: 17 });
  expect(createdPullOf("PR #18 생성됨 (feature/x → main)")).toBeNull();
  expect(createdPullOf("💬 PR #18 생성됨 (claude/issue-17 → main)")).toBeNull();
  expect(createdPullOf("기존 PR 갱신")).toBeNull();
});

test("로그가 없는 실행도 줄이 되고, 최근 실행부터 로그 줄과 섞인다", () => {
  const workRun = (id: number, status: string): WorkflowRun =>
    ({ ...run(id, `claude-work issue #${id}`, "2026-12-20T01:00:00Z", status === "completed" ? "failure" : null), status: status, path: ".github/workflows/claude-work.yml" });
  const runs: WorkflowRun[] = [
    workRun(5, "in_progress"),
    workRun(4, "completed"),
    workRun(3, "completed"),
    { ...workRun(2, "completed"), path: ".github/workflows/claude-dispatch.yml" },
    { ...workRun(1, "completed"), path: ".github/workflows/ci.yml" },
  ];
  const files: LogFile[] = [file(RoleKey.WORK, 4)];
  const runRows: LogRow[] = rowsOfRunsWithoutLog(runs, files, true);
  // 로그가 있는 4 와 엔진 워크플로가 아닌 1 은 빠진다
  expect(runRows.map((row: LogRow) => [row.runId, row.role, row.isPeriodic, row.state?.status, row.target, row.files.length])).toEqual([
    [5, RoleKey.WORK, false, "in_progress", { kind: "issue", number: 5 }, 0],
    [3, RoleKey.WORK, false, "completed", { kind: "issue", number: 3 }, 0],
    [2, RoleKey.DISPATCH, true, "completed", { kind: "issue", number: 2 }, 0],
  ]);
  expect(rowsOfRunsWithoutLog(runs, files, false)[2].isPeriodic).toBe(false);

  const logRows: LogRow[] = logRowsOf(files, new Map(runs.map((found: WorkflowRun) => [found.id, found])), () => null, true);
  expect(mergeRowsByRun(logRows, runRows).map((row: LogRow) => row.key)).toEqual(["run/5", "work/4-1", "run/3", "run/2"]);
});

test("다시 돌리는 중인 실행은 마지막 시도 줄에만 지금 상태를 보인다", () => {
  const rerun: WorkflowRun = { ...run(7, "claude-test PR #10", "2026-12-20T01:00:00Z", null), status: "in_progress" };
  const done: LogHeader = { role: "test", runId: 7, attempt: 1, target: "pr#10", issue: null, status: "failure", started: "2026-12-20T00:00:00Z", finished: "", did: null };
  const files: LogFile[] = [{ ...file(RoleKey.TEST, 7), attempt: 2 }, file(RoleKey.TEST, 7)];
  const rows: LogRow[] = logRowsOf(files, new Map([[7, rerun]]), () => done, false);

  expect(rows.map((row: LogRow) => [row.isLatestAttempt, row.state?.status, row.state?.conclusion])).toEqual([
    [true, "in_progress", null],
    [false, "completed", "failure"],
  ]);
});
