import { expect, test } from "vitest";

import { type WorkRoundSource, getActivityLines, findActivityMark, findRefixStage, findRunActivity, makeWorkRounds } from "./work-rounds";
import { Stage } from "@/features/dashboard/types/stage";
import { TaskState } from "@/features/dashboard/types/task-state";
import type { WorkRound } from "@/features/dashboard/types/work-round";
import type { WorkTask } from "@/features/dashboard/types/work-task";
import type { Comment } from "@/types/github/comment";
import type { Commit } from "@/types/github/commit";
import type { WorkflowRun } from "@/types/github/workflow-run";

function createCommit(sha: string, message: string, date: string): Commit {
  return {
    sha,
    html_url: `https://example.invalid/${sha}`,
    commit: { message, committer: { date } },
  };
}

function createComment(body: string, createdAt: string): Comment {
  return {
    id: 1,
    body,
    created_at: createdAt,
    updated_at: createdAt,
    html_url: `https://example.invalid/${createdAt}`,
    issue_url: "https://example.invalid/issues/10",
    author_association: "OWNER",
  };
}

function createSource(overrides: Partial<WorkRoundSource>): WorkRoundSource {
  return {
    commits: [],
    taskTexts: [],
    pullRequestComments: [],
    testRuns: [],
    isWorkerRunning: false,
    planTime: null,
    ...overrides,
  };
}

test("커밋을 회차로 나누고 할 일과 짝지으며 테스터 커밋은 뺀다", (): void => {
  const commits: Commit[] = [
    createCommit("a", "feat: 첫째\n\n할 일: 1/3", "2026-01-01T01:00:00Z"),
    createCommit("b", "feat: 둘째\n\n할 일: 2/3", "2026-01-01T02:00:00Z"),
    createCommit("t", "test: 테스터가 더한 테스트", "2026-01-01T03:30:00Z"),
    createCommit("c", "fix: 재작업", "2026-01-01T05:00:00Z"),
  ];
  const comments: Comment[] = [createComment("## 🧪 Claude 테스트 ❌\n실패", "2026-01-01T04:00:00Z"), createComment("## 🔍 Claude 코드 리뷰 ✅\n통과", "2026-01-01T06:00:00Z")];
  const testRun: WorkflowRun = {
    id: 1,
    name: "claude-test",
    path: ".github/workflows/claude-test.yml",
    display_title: "claude-test PR #10",
    status: "completed",
    conclusion: "success",
    run_started_at: "2026-01-01T03:00:00Z",
    updated_at: "2026-01-01T04:00:00Z",
    html_url: "https://example.invalid/run",
  };

  const rounds: WorkRound[] = makeWorkRounds(
    createSource({
      commits,
      taskTexts: ["첫째", "둘째", "셋째"],
      pullRequestComments: comments,
      testRuns: [testRun],
      isWorkerRunning: true,
    }),
  );

  expect(rounds.map((round: WorkRound): number => round.round)).toEqual([1, 2]);
  expect(rounds[0].tasks.map((task: WorkTask): TaskState => task.state)).toEqual([TaskState.DONE, TaskState.DONE, TaskState.TODO]);
  expect(rounds[0].tasks[1].commits.map((commit: Commit): string => commit.sha)).toEqual(["b"]);
  expect(rounds[0].otherCommits).toEqual([]);
  expect(rounds[1].otherCommits.map((commit: Commit): string => commit.sha)).toEqual(["c"]);
});

test("일꾼이 도는 동안 마지막 회차의 다음 할 일을 하는 중으로 표시한다", (): void => {
  const commits: Commit[] = [createCommit("a", "feat: 첫째\n\n할 일: 1/3", "2026-01-01T01:00:00Z")];

  const rounds: WorkRound[] = makeWorkRounds(createSource({ commits, taskTexts: ["첫째", "둘째", "셋째"], isWorkerRunning: true }));

  expect(rounds[0].tasks.map((task: WorkTask): TaskState => task.state)).toEqual([TaskState.DONE, TaskState.DOING, TaskState.TODO]);
});

test("일꾼이 다시 고치는 까닭은 테스트, 리뷰, CI 가운데 마지막 결과가 실패인 단계다", (): void => {
  const failedTest: Comment = createComment("## 🧪 Claude 테스트 — ❌ 실패 (1/3)", "2026-12-18T01:00:00Z");
  const passedTest: Comment = createComment("## 🧪 Claude 테스트 — ✅ 통과", "2026-12-18T02:00:00Z");
  const failedReview: Comment = createComment("## 🔍 Claude 코드 리뷰 — ❌ 수정 요청", "2026-12-18T03:00:00Z");
  const passedReview: Comment = createComment("## 🔍 Claude 코드 리뷰 — ✅ 통과", "2026-12-18T04:00:00Z");
  const failedCi: Comment = createComment("## 🛠 CI 실패 (1/2)", "2026-12-18T05:00:00Z");

  expect(findRefixStage([])).toBeNull();
  expect(findRefixStage([failedTest])).toBe(Stage.TEST);
  expect(findRefixStage([failedTest, passedTest])).toBeNull();
  expect(findRefixStage([failedTest, passedTest, failedReview])).toBe(Stage.REVIEW);
  expect(findRefixStage([passedTest, passedReview, failedCi])).toBe(Stage.CI);
});

test("다시 착수해 새 계획이 올라오면 그 앞의 커밋은 새 할 일과 짝짓지 않는다", (): void => {
  const commits: Commit[] = [createCommit("old", "feat: 옛 계획\n\n할 일: 1/3", "2026-01-01T01:00:00Z"), createCommit("new", "feat: 새 계획\n\n할 일: 2/2", "2026-01-02T01:00:00Z")];
  const rounds: WorkRound[] = makeWorkRounds(createSource({ commits, taskTexts: ["첫째", "둘째"], planTime: "2026-01-02T00:00:00Z" }));

  expect(rounds[0].tasks.map((task: WorkTask): TaskState => task.state)).toEqual([TaskState.TODO, TaskState.DONE]);
  expect(rounds[0].otherCommits.map((commit: Commit): string => commit.sha)).toEqual(["old"]);
});

test("Eval 보고는 테스트 결과로 보지 않는다", (): void => {
  const comments: Comment[] = [createComment("## 🧪 Claude 테스트 — ✅ 통과", "2026-01-01T01:00:00Z"), createComment("## 🧪 Eval — my-skill ❌", "2026-01-01T02:00:00Z")];
  expect(findRefixStage(comments)).toBeNull();
});

test("활동 코멘트에서 첫 줄과 펜스를 빼고 기록 줄만 읽는다", (): void => {
  const body: string = "📡 일꾼 활동이에요. 마지막 40줄:\n\n````text\n→ Read  src/a.ts\n💬 고칠게요\n````\n";
  expect(getActivityLines(createComment(body, "2026-01-01T00:00:00Z"))).toEqual(["→ Read  src/a.ts", "💬 고칠게요"]);
});

test("활동 코멘트는 숨은 표시로 실행과 짝짓고, 표시가 없으면 실행이 시작한 뒤의 것만 본다", (): void => {
  const note = (run: number | null, at: string): Comment => ({
    ...createComment(`📡 활동이에요.\n\n\u0060\u0060\u0060\u0060text\n→ Read  a.ts\n\u0060\u0060\u0060\u0060\n${run === null ? "" : `<!-- claude-run:${run} lines:41 -->\n`}`, at),
  });
  const run = (id: number, startedAt: string): WorkflowRun => ({
    id,
    name: "",
    path: ".github/workflows/claude-work.yml",
    display_title: "",
    status: "in_progress",
    conclusion: null,
    run_started_at: startedAt,
    updated_at: startedAt,
    html_url: "",
  });
  const work: Comment = note(1, "2026-01-01T00:00:20Z");
  const review: Comment = note(2, "2026-01-01T00:02:20Z");
  expect(getActivityLines(work)).toEqual(["→ Read  a.ts"]);
  expect(findActivityMark(work)).toEqual({ run: 1, total: 41 });
  expect(findRunActivity([work, review], run(1, "2026-01-01T00:00:00Z"))).toBe(work);
  expect(findRunActivity([work, review], null)).toBe(review);
  const old: Comment = note(null, "2026-01-01T00:00:20Z");
  expect(findRunActivity([old], run(3, "2026-01-01T00:01:00Z"))).toBeUndefined();
  expect(findRunActivity([old], run(3, "2026-01-01T00:00:00Z"))).toBe(old);
});

test("CI 실패도 회차를 끝내, 고치는 커밋은 다음 회차로 가고 계획의 할 일은 하는 중이 아니다", (): void => {
  const rounds: WorkRound[] = makeWorkRounds(
    createSource({
      commits: [createCommit("a", "feat: 첫째\n\n할 일: 1/2", "2026-01-01T01:00:00Z"), createCommit("b", "fix: CI 고침", "2026-01-01T03:00:00Z")],
      taskTexts: ["첫째", "둘째"],
      pullRequestComments: [createComment("## 🛠 CI 실패 (1/2)", "2026-01-01T02:00:00Z")],
      isWorkerRunning: true,
    }),
  );

  expect(rounds.map((round: WorkRound): number => round.round)).toEqual([1, 2]);
  expect(rounds[0].tasks.map((task: WorkTask): TaskState => task.state)).toEqual([TaskState.DONE, TaskState.TODO]);
  expect(rounds[1].otherCommits.map((commit: Commit): string => commit.sha)).toEqual(["b"]);
});
