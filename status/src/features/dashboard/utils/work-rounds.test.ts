import { expect, test } from "vitest";

import { workRounds } from "./work-rounds";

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
  expect(rounds[0].tasks.map((task) => task.state)).toEqual([TaskState.Done, TaskState.Done, TaskState.Todo]);
  expect(rounds[0].tasks[1].commits.map((commit: Commit) => commit.sha)).toEqual(["b"]);
  expect(rounds[0].otherCommits).toEqual([]);
  expect(rounds[1].otherCommits.map((commit: Commit) => commit.sha)).toEqual(["c"]);
});

test("일꾼이 도는 동안 마지막 회차의 다음 할 일을 하는 중으로 표시한다", () => {
  const commits: Commit[] = [createCommit("a", "feat: 첫째\n\n할 일: 1/3", "2026-01-01T01:00:00Z")];

  const rounds: WorkRound[] = workRounds(commits, ["첫째", "둘째", "셋째"], [], [], true);

  expect(rounds[0].tasks.map((task) => task.state)).toEqual([TaskState.Done, TaskState.Doing, TaskState.Todo]);
});
