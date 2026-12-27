import { expect, test } from "vitest";

import { findMergeBlock, findReviewedSha, findUnreviewedSha } from "./merge-block";

import { makeCheckFromStatus } from "@/features/dashboard/api/pull-request";
import type { CheckRun } from "@/types/github/check-run";
import type { PullRequest } from "@/types/github/pull-request";

function createPullRequest(change: Partial<PullRequest>): PullRequest {
  return {
    number: 3,
    title: "t",
    state: "open",
    html_url: "https://example.invalid/3",
    updated_at: "2026-01-01T00:00:00Z",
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
  return { id: 1, name, status, conclusion, html_url: "https://example.invalid/c" };
}

test("초안, 충돌, 실패한 검사, 도는 검사, 읽지 못한 검사는 병합을 막고 취소된 검사는 막지 않는다", () => {
  const cancelled = createCheck("claude-work", "completed", "cancelled");
  expect(findMergeBlock(createPullRequest({ draft: true }), [])).toContain("초안");
  expect(findMergeBlock(createPullRequest({ mergeable: false }), [])).toContain("충돌");
  expect(
    findMergeBlock(createPullRequest({}), [cancelled, createCheck("ci", "completed", "failure")]),
  ).toContain("ci");
  expect(findMergeBlock(createPullRequest({}), [createCheck("ci", "in_progress", null)])).toContain(
    "끝나지 않은",
  );
  expect(findMergeBlock(createPullRequest({}), undefined)).toContain("읽지 못했어요");
  expect(findMergeBlock(createPullRequest({ mergeable: null }), [cancelled])).toBeNull();
});

test("커밋 상태(statuses)도 검사로 보고 실패나 진행 중이면 병합을 막는다", () => {
  const failed = makeCheckFromStatus({
    id: 2,
    context: "jenkins",
    state: "error",
    target_url: null,
  });
  const pending = makeCheckFromStatus({
    id: 3,
    context: "vercel",
    state: "pending",
    target_url: null,
  });
  const passed = makeCheckFromStatus({
    id: 4,
    context: "vercel",
    state: "success",
    target_url: null,
  });
  expect(findMergeBlock(createPullRequest({}), [failed])).toContain("jenkins");
  expect(findMergeBlock(createPullRequest({}), [pending])).toContain("끝나지 않은");
  expect(findMergeBlock(createPullRequest({}), [passed])).toBeNull();
});

const OLD = "a".repeat(40);
const NEW = "b".repeat(40);
const review = (sha: string): { body: string } => ({
  body: `## 리뷰 — 통과\n\n좋아요\n<!-- claude-review sha=${sha} -->\n`,
});

test("리뷰어가 마지막으로 본 커밋을 줄 머리의 표식에서 읽는다", () => {
  expect(findReviewedSha([])).toBeNull();
  expect(findReviewedSha([review(OLD), { body: "사람 코멘트" }, review(NEW), { body: "끝" }])).toBe(
    NEW,
  );
  expect(
    findReviewedSha([
      { body: `+<!-- claude-review sha=${NEW} -->` },
      { body: "<!-- claude-review sha=abc -->" },
    ]),
  ).toBeNull();
});

test("통과로 보이는 열린 PR 의 머리가 리뷰한 커밋과 다르면 그 머리를 알린다", () => {
  const passed = (change: Partial<PullRequest> = {}): PullRequest =>
    createPullRequest({
      head: { ref: "claude/issue-3", sha: NEW },
      labels: [{ name: "claude-passed" } as PullRequest["labels"][number]],
      ...change,
    });
  expect(findUnreviewedSha(passed(), [review(OLD)])).toBe(NEW);
  expect(
    findUnreviewedSha(
      passed({ labels: [{ name: "claude-ci" } as PullRequest["labels"][number]] }),
      [review(OLD)],
    ),
  ).toBe(NEW);
  expect(findUnreviewedSha(passed(), [review(OLD), review(NEW)])).toBeNull();
  expect(findUnreviewedSha(passed(), [])).toBeNull();
  expect(
    findUnreviewedSha(
      passed({ labels: [{ name: "claude-testing" } as PullRequest["labels"][number]] }),
      [review(OLD)],
    ),
  ).toBeNull();
  expect(findUnreviewedSha(passed({ state: "closed" }), [review(OLD)])).toBeNull();
  expect(findUnreviewedSha(null, [review(OLD)])).toBeNull();
});
