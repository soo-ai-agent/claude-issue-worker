import { expect, test } from "vitest";

import { runBelongsToIssue } from "./stage";

import type { WorkflowRun } from "@/types/github";

function createRun(path: string, displayTitle: string): WorkflowRun {
  return {
    id: 1,
    name: "claude-work",
    path: path,
    display_title: displayTitle,
    status: "completed",
    conclusion: "success",
    run_started_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:10:00Z",
    html_url: "https://example.invalid/run",
  };
}

test("실행 이름 끝의 issue/PR 번호로 이슈의 실행을 가린다", () => {
  const workRun: WorkflowRun = createRun(".github/workflows/claude-work.yml", "claude-work issue #5");
  const testRun: WorkflowRun = createRun(".github/workflows/claude-test.yml", "claude-test PR #10");
  const dispatchRun: WorkflowRun = createRun(".github/workflows/claude-dispatch.yml", "claude-dispatch issue #5");

  expect(runBelongsToIssue(workRun, 5, [])).toBe(true);
  expect(runBelongsToIssue(workRun, 50, [])).toBe(false);
  expect(runBelongsToIssue(testRun, 5, [10])).toBe(true);
  // PR 번호 10 은 이슈 번호 10 이 아니다
  expect(runBelongsToIssue(testRun, 10, [])).toBe(false);
  expect(runBelongsToIssue(dispatchRun, 5, [])).toBe(false);
});
