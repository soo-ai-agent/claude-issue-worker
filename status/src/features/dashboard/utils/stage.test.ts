import { expect, test } from "vitest";

import { createCards, pullRequestsWithoutCard, runBelongsToIssue, stageOfIssue, unfinishedRunOfDetail } from "./stage";

import { Stage } from "@/features/dashboard/types/stage";
import { Progress } from "@/features/dashboard/types/progress";
import type { IssueDetail } from "@/types/issue-detail";
import type { Issue } from "@/types/github/issue";
import type { Label } from "@/types/github/label";
import type { PullRequest } from "@/types/github/pull-request";
import type { WorkflowRun } from "@/types/github/workflow-run";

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

function labels(...names: string[]): Label[] {
  return names.map((name: string) => ({ name: name }));
}

test("사용량 한도 라벨이 있으면 쉬는 중이고, PR 이 없으면 작업 단계로 본다", () => {
  const issue: Issue = {
    number: 7, title: "", state: "open", created_at: "", updated_at: "", html_url: "", body: "",
    labels: labels("claude", "claude-sent", "claude-limit"),
  };
  const pullRequest: PullRequest = {
    number: 10, title: "", state: "open", html_url: "", updated_at: "", merged_at: null, draft: false, head: { ref: "", sha: "" }, base: { ref: "" },
    labels: labels("claude-reviewing", "claude-limit"),
  };

  expect(stageOfIssue(issue, null, [])).toEqual({ progress: Progress.LIMITED, stage: Stage.WORK });
  expect(stageOfIssue({ ...issue, labels: [] }, pullRequest, [])).toEqual({ progress: Progress.LIMITED, stage: Stage.REVIEW });
});

test("리뷰를 통과한 PR 은 CI 단계다", () => {
  const issue: Issue = {
    number: 5, title: "", state: "open", created_at: "", updated_at: "", html_url: "", body: "", labels: [],
  };
  const pullRequest: PullRequest = {
    number: 10, title: "", state: "open", html_url: "", updated_at: "", merged_at: null, draft: false, head: { ref: "", sha: "" }, base: { ref: "" }, labels: labels("claude-ci"),
  };

  expect(stageOfIssue(issue, pullRequest, [])).toEqual({ progress: Progress.WAITING, stage: Stage.CI });
});

test("작업 라벨이 2시간 넘게 남았으면 사람 확인, 질문에 사람이 답했으면 착수 대기다", () => {
  const issue: Issue = {
    number: 5, title: "", state: "open", created_at: "", updated_at: "2026-01-01T00:00:00Z", html_url: "", body: "",
    labels: labels("claude", "claude-sent", "claude-working"),
  };
  const sent: Issue = { ...issue, labels: labels("claude", "claude-sent") };

  expect(stageOfIssue(issue, null, []).progress).toBe(Progress.NEEDS_PERSON);
  expect(stageOfIssue({ ...issue, updated_at: new Date().toISOString() }, null, [])).toEqual({ progress: Progress.WAITING, stage: Stage.WORK });
  expect(stageOfIssue(sent, null, []).progress).toBe(Progress.NEEDS_PERSON);
  expect(stageOfIssue(sent, null, [], true)).toEqual({ progress: Progress.WAITING, stage: Stage.QUEUE });
});

test("도는 실행은 이 이슈와 그 PR 의 끝나지 않은 역할 실행만 고른다", () => {
  const done: WorkflowRun = createRun(".github/workflows/claude-work.yml", "claude-work issue #5");
  const other: WorkflowRun = { ...createRun(".github/workflows/claude-work.yml", "claude-work issue #6"), status: "in_progress" };
  const review: WorkflowRun = { ...createRun(".github/workflows/claude-review.yml", "claude-review PR #9"), status: "queued" };
  const detail = (runs: WorkflowRun[], pr: boolean): IssueDetail => ({
    issue: { number: 5 } as Issue, comments: [], issueEvents: [], pullRequestComments: [], pullRequestEvents: [], commits: [],
    pullRequest: pr ? { number: 9 } as PullRequest : null, runs: runs,
  });
  expect(unfinishedRunOfDetail(detail([done, other, review], true))).toBe(review);
  expect(unfinishedRunOfDetail(detail([done, other, review], false))).toBeNull();
  // 같은 브랜치의 다음 실행이 뒤에서 기다리면 도는 실행을 고른다
  const working: WorkflowRun = { ...done, id: 2, status: "in_progress" };
  const waiting: WorkflowRun = { ...done, id: 3, status: "queued" };
  expect(unfinishedRunOfDetail(detail([waiting, working], false))).toBe(working);
});

test("이슈 목록에 없는 PR 은 일꾼 브랜치의 PR 가운데 카드에 묶이지 않은 것만 고른다", () => {
  const issue: Issue = {
    number: 5, title: "", state: "open", created_at: "", updated_at: "", html_url: "", body: "", labels: [],
  };
  const pullRequestOf = (number: number, ref: string): PullRequest => ({
    number: number, title: "", state: "open", html_url: "", updated_at: "", merged_at: null, draft: false, head: { ref: ref, sha: "" }, base: { ref: "main" }, labels: [],
  });
  const pullRequests: PullRequest[] = [pullRequestOf(10, "claude/issue-5"), pullRequestOf(11, "claude/issue-99"), pullRequestOf(12, "feature/by-hand")];
  const cards = createCards({ issues: [issue], pullRequests: pullRequests, runs: [], repliedIssueNumbers: [] });

  expect(pullRequestsWithoutCard(pullRequests, cards).map((pullRequest: PullRequest) => pullRequest.number)).toEqual([11]);
});
