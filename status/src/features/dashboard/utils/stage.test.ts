import { expect, test } from "vitest";

import { makeIssueCards, getPersonTodoCandidates, getPullRequestsWithoutCard, getIssueStage, makeStageSentence } from "./stage";
import { findUnfinishedRun, isRunOfIssue } from "./issue-runs";
import { type IssueCard, PersonCause, Stage, Progress, type StageState } from "@/features/dashboard/types";
import type { Issue, Label, PullRequest, WorkflowRun } from "@/types/github";

function createRun(path: string, displayTitle: string): WorkflowRun {
  return {
    id: 1,
    name: "claude-work",
    path,
    display_title: displayTitle,
    status: "completed",
    conclusion: "success",
    run_started_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:10:00Z",
    html_url: "https://example.invalid/run",
  };
}

test("실행 이름 끝의 issue/PR 번호로 이슈의 실행을 가린다", (): void => {
  const workRun: WorkflowRun = createRun(".github/workflows/claude-work.yml", "claude-work issue #5");
  const testRun: WorkflowRun = createRun(".github/workflows/claude-test.yml", "claude-test PR #10");
  const dispatchRun: WorkflowRun = createRun(".github/workflows/claude-dispatch.yml", "claude-dispatch issue #5");

  expect(isRunOfIssue(workRun, 5, [])).toBe(true);
  expect(isRunOfIssue(workRun, 50, [])).toBe(false);
  expect(isRunOfIssue(testRun, 5, [10])).toBe(true);
  expect(isRunOfIssue(testRun, 10, [])).toBe(false);
  expect(isRunOfIssue(dispatchRun, 5, [])).toBe(false);
});

function labels(...names: readonly string[]): Label[] {
  return names.map((name: string) => ({ name }));
}

test("사용량 한도 라벨이 있으면 쉬는 중이고, PR 이 없으면 작업 단계로 본다", (): void => {
  const issue: Issue = {
    number: 7,
    title: "",
    state: "open",
    created_at: "",
    updated_at: "",
    html_url: "",
    body: "",
    labels: labels("claude", "claude-sent", "claude-limit"),
    milestone: null,
  };
  const pullRequest: PullRequest = {
    number: 10,
    title: "",
    state: "open",
    html_url: "",
    updated_at: "",
    merged_at: "",
    draft: false,
    hasConflict: false,
    head: { ref: "", sha: "", repo: { full_name: "" } },
    base: { ref: "" },
    labels: labels("claude-reviewing", "claude-limit"),
  };

  expect(getIssueStage(issue, null, [], false)).toEqual({ progress: Progress.LIMITED, stage: Stage.WORK });
  expect(getIssueStage({ ...issue, labels: [] }, pullRequest, [], false)).toEqual({
    progress: Progress.LIMITED,
    stage: Stage.REVIEW,
  });
  expect(getIssueStage({ ...issue, state: "closed" }, null, [], false)).toEqual({
    progress: Progress.WAITING,
    stage: Stage.CLOSED,
  });
});

test("리뷰를 통과한 PR 은 CI 단계다", (): void => {
  const issue: Issue = {
    number: 5,
    title: "",
    state: "open",
    created_at: "",
    updated_at: "",
    html_url: "",
    body: "",
    labels: [],
    milestone: null,
  };
  const pullRequest: PullRequest = {
    number: 10,
    title: "",
    state: "open",
    html_url: "",
    updated_at: "",
    merged_at: "",
    draft: false,
    hasConflict: false,
    head: { ref: "", sha: "", repo: { full_name: "" } },
    base: { ref: "" },
    labels: labels("claude-ci"),
  };

  expect(getIssueStage(issue, pullRequest, [], false)).toEqual({
    progress: Progress.WAITING,
    stage: Stage.CI,
  });
});

test("작업 라벨이 2시간 넘게 남았으면 사람 확인, 질문에 사람이 답했으면 착수 대기다", (): void => {
  const issue: Issue = {
    number: 5,
    title: "",
    state: "open",
    created_at: "",
    updated_at: "2026-01-01T00:00:00Z",
    html_url: "",
    body: "",
    labels: labels("claude", "claude-sent", "claude-working"),
    milestone: null,
  };
  const sent: Issue = { ...issue, labels: labels("claude", "claude-sent") };

  expect(getIssueStage(issue, null, [], false).progress).toBe(Progress.NEEDS_PERSON);
  expect(getIssueStage({ ...issue, updated_at: new Date().toISOString() }, null, [], false)).toEqual({
    progress: Progress.WAITING,
    stage: Stage.WORK,
  });
  expect(getIssueStage(sent, null, [], false).progress).toBe(Progress.NEEDS_PERSON);
  expect(getIssueStage(sent, null, [], true)).toEqual({
    progress: Progress.WAITING,
    stage: Stage.QUEUE,
  });
});

test("도는 실행은 이 이슈와 그 PR 의 끝나지 않은 역할 실행만 고른다", (): void => {
  const done: WorkflowRun = createRun(".github/workflows/claude-work.yml", "claude-work issue #5");
  const other: WorkflowRun = {
    ...createRun(".github/workflows/claude-work.yml", "claude-work issue #6"),
    status: "in_progress",
  };
  const review: WorkflowRun = {
    ...createRun(".github/workflows/claude-review.yml", "claude-review PR #9"),
    status: "queued",
  };
  expect(findUnfinishedRun([done, other, review], 5, [9])?.run).toBe(review);
  expect(findUnfinishedRun([done, other, review], 5, [])).toBeNull();
  const working: WorkflowRun = { ...done, id: 2, status: "in_progress" };
  const waiting: WorkflowRun = { ...done, id: 3, status: "queued" };
  expect(findUnfinishedRun([waiting, working], 5, [])?.run).toBe(working);
});

test("차례를 기다리는 실행은 돈다고 적지 않고, 도는 실행이 함께 있으면 그것을 적는다", (): void => {
  const issue: Issue = { number: 5, state: "open", labels: [] as Label[] } as Issue;
  const work: WorkflowRun = createRun(".github/workflows/claude-work.yml", "claude-work issue #5");
  const queued: WorkflowRun = { ...work, status: "queued" };
  const working: WorkflowRun = { ...work, status: "in_progress" };

  const queuedStage: StageState = getIssueStage(issue, null, [queued], false);
  expect(makeStageSentence(queuedStage)).toBe("일꾼 실행이 차례를 기다려요");
  const workingStage: StageState = getIssueStage(issue, null, [queued, working], false);
  expect(makeStageSentence(workingStage)).toContain("일꾼 실행이 도는 중이에요");
});

test("이슈 목록에 없는 PR 은 일꾼 브랜치의 PR 가운데 카드에 묶이지 않은 것만 고른다", (): void => {
  const issue: Issue = {
    number: 5,
    title: "",
    state: "open",
    created_at: "",
    updated_at: "",
    html_url: "",
    body: "",
    labels: [],
    milestone: null,
  };
  const pullRequestOf = (number: number, ref: string): PullRequest => ({
    number,
    title: "",
    state: "open",
    html_url: "",
    updated_at: "",
    merged_at: "",
    draft: false,
    hasConflict: false,
    head: { ref, sha: "", repo: { full_name: "" } },
    base: { ref: "main" },
    labels: [],
  });
  const pullRequests: PullRequest[] = [pullRequestOf(10, "claude/issue-5"), pullRequestOf(11, "claude/issue-99"), pullRequestOf(12, "feature/by-hand")];
  const cards: IssueCard[] = makeIssueCards({
    issues: [issue],
    pullRequests,
    runs: [],
    repliedIssueNumbers: [],
  });

  expect(getPullRequestsWithoutCard(pullRequests, cards).map((pullRequest: PullRequest): number => pullRequest.number)).toEqual([11]);
});

test("내가 할 일은 멈춘 이슈를 앞에, 병합만 남은 이슈를 뒤에 두고 한도로 쉬는 이슈는 뺀다", (): void => {
  const card = (number: number, state: IssueCard["state"]): IssueCard => ({
    issue: { number } as Issue,
    pullRequest: null,
    state,
  });
  const cards: IssueCard[] = [
    card(1, { progress: Progress.WAITING, stage: Stage.MERGE }),
    card(2, { progress: Progress.LIMITED, stage: Stage.MERGE }),
    card(3, { progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause: PersonCause.HALTED }),
    card(4, { progress: Progress.WAITING, stage: Stage.QUEUE }),
    card(5, { progress: Progress.RUNNING, stage: Stage.WORK, since: "2026-01-01T00:00:00Z", isInLine: false }),
  ];

  expect(getPersonTodoCandidates(cards).map((item: IssueCard): number => item.issue.number)).toEqual([3, 1]);
});

test("통과한 PR 이라도 일꾼이 새 요청을 작업하고 있으면 병합이 아니라 작업 단계로 본다", (): void => {
  const issue: Issue = {
    number: 7,
    title: "",
    state: "open",
    created_at: "",
    updated_at: new Date().toISOString(),
    html_url: "",
    body: "",
    labels: labels("claude", "claude-sent", "claude-working"),
    milestone: null,
  };
  const pullRequest: PullRequest = {
    number: 10,
    title: "",
    state: "open",
    html_url: "",
    updated_at: "",
    merged_at: "",
    draft: false,
    hasConflict: false,
    head: { ref: "", sha: "", repo: { full_name: "" } },
    base: { ref: "" },
    labels: labels("claude-passed"),
  };

  expect(getIssueStage(issue, pullRequest, [], false)).toEqual({ progress: Progress.WAITING, stage: Stage.WORK });
  expect(getIssueStage({ ...issue, updated_at: "2026-01-01T00:00:00Z" }, pullRequest, [], false)).toEqual({ progress: Progress.WAITING, stage: Stage.MERGE });
});
