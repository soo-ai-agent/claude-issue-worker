import { expect, test } from "vitest";

import { findMergeBlock } from "./merge-block";

import { checkOfStatus } from "@/api/pull-request";
import type { CheckRun, PullRequest } from "@/types/github";

function createPullRequest(change: Partial<PullRequest>): PullRequest {
  return {
    number: 3,
    title: "t",
    state: "open",
    html_url: "https://example.invalid/3",
    merged_at: null,
    draft: false,
    mergeable: true,
    head: { ref: "claude/issue-3", sha: "abc" },
    base: { ref: "main" },
    labels: [],
    ...change,
  };
}

function createCheck(name: string, status: string, conclusion: string | null): CheckRun {
  return { id: 1, name: name, status: status, conclusion: conclusion, html_url: "https://example.invalid/c" };
}

test("초안, 충돌, 실패한 검사, 도는 검사, 읽지 못한 검사는 병합을 막고 취소된 검사는 막지 않는다", () => {
  const cancelled: CheckRun = createCheck("claude-work", "completed", "cancelled");
  expect(findMergeBlock(createPullRequest({ draft: true }), [])).toContain("초안");
  expect(findMergeBlock(createPullRequest({ mergeable: false }), [])).toContain("충돌");
  expect(findMergeBlock(createPullRequest({}), [cancelled, createCheck("ci", "completed", "failure")])).toContain("ci");
  expect(findMergeBlock(createPullRequest({}), [createCheck("ci", "in_progress", null)])).toContain("끝나지 않은");
  expect(findMergeBlock(createPullRequest({}), undefined)).toContain("읽지 못했어요");
  expect(findMergeBlock(createPullRequest({ mergeable: null }), [cancelled])).toBeNull();
});

test("커밋 상태(statuses)도 검사로 보고 실패나 진행 중이면 병합을 막는다", () => {
  const failed: CheckRun = checkOfStatus({ id: 2, context: "jenkins", state: "error", target_url: null });
  const pending: CheckRun = checkOfStatus({ id: 3, context: "vercel", state: "pending", target_url: null });
  const passed: CheckRun = checkOfStatus({ id: 4, context: "vercel", state: "success", target_url: null });
  expect(findMergeBlock(createPullRequest({}), [failed])).toContain("jenkins");
  expect(findMergeBlock(createPullRequest({}), [pending])).toContain("끝나지 않은");
  expect(findMergeBlock(createPullRequest({}), [passed])).toBeNull();
});
