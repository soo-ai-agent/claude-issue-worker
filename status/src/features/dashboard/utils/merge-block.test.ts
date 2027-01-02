import { expect, test } from "vitest";

import { RemainingWork, findMergeBlock, findRemainingWork, findReviewedSha, findUnreviewedSha } from "./merge-block";

import { makeCheckFromStatus } from "@/features/dashboard/api/pull-request";
import type { CheckRun, Comment, Issue, PullRequest } from "@/types/github";
import type { IssueDetail } from "@/types/shared";

function createPullRequest(change: Partial<PullRequest>): PullRequest {
  return {
    number: 3,
    title: "t",
    state: "open",
    html_url: "https://example.invalid/3",
    updated_at: "2026-01-01T00:00:00Z",
    merged_at: "",
    draft: false,
    hasConflict: false,
    head: { ref: "claude/issue-3", sha: "abc", repo: { full_name: "o/r" } },
    base: { ref: "main" },
    labels: [],
    ...change,
  };
}

function createCheck(name: string, status: string, conclusion: string): CheckRun {
  return { id: 1, name, status, conclusion, html_url: "https://example.invalid/c" };
}

test("초안, 충돌, 실패한 검사, 도는 검사, 읽지 못한 검사는 병합을 막고 취소된 검사는 막지 않는다", (): void => {
  const cancelled: CheckRun = createCheck("claude-work", "completed", "cancelled");
  expect(findMergeBlock(createPullRequest({ draft: true }), [])).toContain("초안");
  expect(findMergeBlock(createPullRequest({ hasConflict: true }), [])).toContain("충돌");
  expect(findMergeBlock(createPullRequest({}), [cancelled, createCheck("ci", "completed", "failure")])).toContain("ci");
  expect(findMergeBlock(createPullRequest({}), [createCheck("ci", "in_progress", "")])).toContain("끝나지 않은");
  expect(findMergeBlock(createPullRequest({}), undefined)).toContain("읽지 못했어요");
  expect(findMergeBlock(createPullRequest({ hasConflict: false }), [cancelled])).toBe("");
});

test("커밋 상태(statuses)도 검사로 보고 실패나 진행 중이면 병합을 막는다", (): void => {
  const failed: CheckRun = makeCheckFromStatus({
    id: 2,
    context: "jenkins",
    state: "error",
    target_url: null,
  });
  const pending: CheckRun = makeCheckFromStatus({
    id: 3,
    context: "vercel",
    state: "pending",
    target_url: null,
  });
  const passed: CheckRun = makeCheckFromStatus({
    id: 4,
    context: "vercel",
    state: "success",
    target_url: null,
  });
  expect(findMergeBlock(createPullRequest({}), [failed])).toContain("jenkins");
  expect(findMergeBlock(createPullRequest({}), [pending])).toContain("끝나지 않은");
  expect(findMergeBlock(createPullRequest({}), [passed])).toBe("");
});

const OLD: string = "a".repeat(40);
const NEW: string = "b".repeat(40);
const review = (sha: string): { body: string } => ({
  body: `## 리뷰 — 통과\n\n좋아요\n<!-- claude-review sha=${sha} -->\n`,
});

test("리뷰어가 마지막으로 본 커밋을 줄 머리의 표식에서 읽는다", (): void => {
  expect(findReviewedSha([])).toBe("");
  expect(findReviewedSha([review(OLD), { body: "사람 코멘트" }, review(NEW), { body: "끝" }])).toBe(NEW);
  expect(findReviewedSha([{ body: `+<!-- claude-review sha=${NEW} -->` }, { body: "<!-- claude-review sha=abc -->" }])).toBe("");
});

test("통과로 보이는 열린 PR 의 머리가 리뷰한 커밋과 다르면 그 머리를 알린다", (): void => {
  const passed = (change: Partial<PullRequest> = {}): PullRequest =>
    createPullRequest({
      head: { ref: "claude/issue-3", sha: NEW, repo: { full_name: "o/r" } },
      labels: [{ name: "claude-passed" } as PullRequest["labels"][number]],
      ...change,
    });
  expect(findUnreviewedSha(passed(), [review(OLD)])).toBe(NEW);
  expect(findUnreviewedSha(passed({ labels: [{ name: "claude-ci" } as PullRequest["labels"][number]] }), [review(OLD)])).toBe(NEW);
  expect(findUnreviewedSha(passed(), [review(OLD), review(NEW)])).toBe("");
  expect(findUnreviewedSha(passed(), [])).toBe("");
  expect(findUnreviewedSha(passed({ labels: [{ name: "claude-testing" } as PullRequest["labels"][number]] }), [review(OLD)])).toBe("");
  expect(findUnreviewedSha(passed({ state: "closed" }), [review(OLD)])).toBe("");
  expect(findUnreviewedSha(null, [review(OLD)])).toBe("");
});

test("작업 중이거나 한도로 쉬거나 새 요청이 있는 이슈에는 남은 일이 있다", (): void => {
  const now: string = new Date().toISOString();
  const makeDetail = (labels: string[], bodies: string[] = [], updatedAt: string = now): IssueDetail => {
    const issue = { state: "open", updated_at: updatedAt, labels: labels.map((name: string) => ({ name })) } as Issue;
    const comments = bodies.map((body: string): Comment => ({ body, isFromWriter: true, user: { login: "soo" } }) as Comment);
    return { issue, comments } as IssueDetail;
  };
  expect(findRemainingWork(makeDetail(["claude", "claude-sent"]))).toBe(RemainingWork.NONE);
  expect(findRemainingWork(makeDetail(["claude", "claude-working"]))).toBe(RemainingWork.WORKING);
  expect(findRemainingWork(makeDetail(["claude", "claude-limit"]))).toBe(RemainingWork.WORKING);
  expect(findRemainingWork(makeDetail(["claude"], ["이것도 고쳐 주세요"]))).toBe(RemainingWork.WAITING_REQUEST);

  // 죽은 일꾼이 남긴 라벨이다
  expect(findRemainingWork(makeDetail(["claude", "claude-working"], [], "2026-01-01T00:00:00Z"))).toBe(RemainingWork.NONE);
});
