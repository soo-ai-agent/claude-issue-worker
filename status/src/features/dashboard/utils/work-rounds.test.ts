import { expect, test } from "vitest";

import { humanReplied, roundsByStage, withoutFenceLines, workRounds } from "./work-rounds";

import { Stage } from "@/features/dashboard/types/stage";
import { TaskState, type WorkRound } from "@/features/dashboard/types/work-round";
import type { Comment, Commit, WorkflowRun } from "@/types/github";

function createCommit(sha: string, message: string, date: string): Commit {
  return {
    sha: sha,
    html_url: `https://example.invalid/${sha}`,
    commit: { message: message, committer: { date: date } },
  };
}

function createComment(body: string, createdAt: string): Comment {
  return {
    body: body,
    created_at: createdAt,
    updated_at: createdAt,
    html_url: `https://example.invalid/${createdAt}`,
    issue_url: "https://example.invalid/issues/10",
  };
}

test("커밋을 회차로 나누고 할 일과 짝지으며 테스터 커밋은 뺀다", () => {
  const commits: Commit[] = [
    createCommit("a", "feat: 첫째\n\n할 일: 1/3", "2026-01-01T01:00:00Z"),
    createCommit("b", "feat: 둘째\n\n할 일: 2/3", "2026-01-01T02:00:00Z"),
    createCommit("t", "test: 테스터가 더한 테스트", "2026-01-01T03:30:00Z"),
    createCommit("c", "fix: 재작업", "2026-01-01T05:00:00Z"),
  ];
  const comments: Comment[] = [
    createComment("## 🧪 Claude 테스트 ❌\n실패", "2026-01-01T04:00:00Z"),
    createComment("## 🔍 Claude 코드 리뷰 ✅\n통과", "2026-01-01T06:00:00Z"),
  ];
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

  const rounds: WorkRound[] = workRounds(commits, ["첫째", "둘째", "셋째"], comments, [testRun], true);

  expect(rounds.map((round: WorkRound) => round.round)).toEqual([1, 2]);
  expect(rounds[0].tasks.map((task) => task.state)).toEqual([TaskState.DONE, TaskState.DONE, TaskState.TODO]);
  expect(rounds[0].tasks[1].commits.map((commit: Commit) => commit.sha)).toEqual(["b"]);
  expect(rounds[0].otherCommits).toEqual([]);
  expect(rounds[1].otherCommits.map((commit: Commit) => commit.sha)).toEqual(["c"]);
});

test("일꾼이 도는 동안 마지막 회차의 다음 할 일을 하는 중으로 표시한다", () => {
  const commits: Commit[] = [createCommit("a", "feat: 첫째\n\n할 일: 1/3", "2026-01-01T01:00:00Z")];

  const rounds: WorkRound[] = workRounds(commits, ["첫째", "둘째", "셋째"], [], [], true);

  expect(rounds[0].tasks.map((task) => task.state)).toEqual([TaskState.DONE, TaskState.DOING, TaskState.TODO]);
});

test("roundsByStage 는 테스트, 리뷰, CI 고치기 코멘트를 단계마다 센다", () => {
  const comments: Comment[] = [
    createComment("## 🧪 Claude 테스트 — ❌ 실패", "2026-12-18T01:00:00Z"),
    createComment("## 🔍 Claude 코드 리뷰 — ✅ 통과", "2026-12-18T02:00:00Z"),
    createComment("## 🛠 CI 실패 (1/2)", "2026-12-18T03:00:00Z"),
    createComment("## 🛠 CI 실패 (2/2)", "2026-12-18T04:00:00Z"),
  ];

  expect(roundsByStage(comments)).toEqual({ [Stage.TEST]: 1, [Stage.REVIEW]: 1, [Stage.CI]: 2 });
});

test("다시 착수해 새 계획이 올라오면 그 앞의 커밋은 새 할 일과 짝짓지 않는다", () => {
  const commits: Commit[] = [
    createCommit("old", "feat: 옛 계획\n\n할 일: 1/3", "2026-01-01T01:00:00Z"),
    createCommit("new", "feat: 새 계획\n\n할 일: 2/2", "2026-01-02T01:00:00Z"),
  ];
  const rounds: WorkRound[] = workRounds(commits, ["첫째", "둘째"], [], [], false, "2026-01-02T00:00:00Z");

  expect(rounds[0].tasks.map((task) => task.state)).toEqual([TaskState.TODO, TaskState.DONE]);
  expect(rounds[0].otherCommits.map((commit: Commit) => commit.sha)).toEqual(["old"]);
});

test("Eval 보고는 테스트 회차로 세지 않는다", () => {
  const comments: Comment[] = [
    createComment("## 🧪 Claude 테스트 — ✅ 통과", "2026-01-01T01:00:00Z"),
    createComment("## 🧪 Eval — my-skill", "2026-01-01T02:00:00Z"),
  ];
  expect(roundsByStage(comments)[Stage.TEST]).toBe(1);
});

test("엔진의 질문 뒤에 사람 코멘트가 있어야 답한 것으로 본다", () => {
  const ask: Comment = createComment("❓ 착수 전에 확인할게요. ...", "2026-01-01T01:00:00Z");
  const answer: Comment = createComment("## 완료 기준\n- 된다", "2026-01-01T02:00:00Z");
  const result: Comment = createComment("🤖 Claude 실행 결과 ...", "2026-01-01T03:00:00Z");
  expect(humanReplied([ask])).toBe(false);
  expect(humanReplied([ask, answer])).toBe(true);
  expect(humanReplied([answer, ask, result])).toBe(false);
});

test("활동 코멘트의 펜스 줄을 걷어 낸다", () => {
  expect(withoutFenceLines("📡 활동\n````text\n── 계획\n````\n")).toBe("📡 활동\n── 계획\n");
});
