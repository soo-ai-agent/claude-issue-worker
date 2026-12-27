import { expect, test } from "vitest";

import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Turn } from "@/types/turn";
import { TurnState } from "@/types/turn-state";

import {
  findUnfinishedDraftRun,
  readDraftThreadId,
  isAnsweringDraft,
  isStoppedDraftTurn,
  getRunsWithoutReply,
} from "./draft-run";

const NOW = Date.parse("2026-01-01T00:10:00Z");

function run(
  id: number,
  thread: string,
  status: string,
  updatedAt: string = "2026-01-01T00:05:00Z",
): WorkflowRun {
  return {
    id,
    name: "claude-workspace",
    path: "",
    display_title: `claude-workspace _issue-draft/${thread}`,
    status,
    conclusion: null,
    run_started_at: "",
    updated_at: updatedAt,
    html_url: "",
  };
}

function turn(runId: number, state: TurnState): Turn {
  return {
    run: runId,
    at: "2026-01-01T00:00:00Z",
    prompt: "",
    state,
    reply: "",
    activity: "",
    commits: [],
  };
}

test("이 대화의 끝나지 않은 실행만 바쁜 실행으로 본다", () => {
  const runs: WorkflowRun[] = [run(1, "a", "completed"), run(2, "b", "queued")];
  expect(findUnfinishedDraftRun(runs, "a")).toBeNull();
  expect(findUnfinishedDraftRun(runs, "b")?.id).toBe(2);
});

test("실행이 끝났거나 너무 오래된 「하는 중」 차례는 멈춤이고 답하는 중이 아니다", () => {
  const runs: WorkflowRun[] = [run(1, "a", "completed"), run(2, "a", "in_progress")];
  expect(isStoppedDraftTurn(turn(1, TurnState.RUNNING), runs, NOW)).toBe(true);
  expect(isAnsweringDraft([turn(1, TurnState.RUNNING)], runs, NOW)).toBe(false);
  expect(isAnsweringDraft([turn(2, TurnState.RUNNING)], runs, NOW)).toBe(true);
  expect(isStoppedDraftTurn(turn(3, TurnState.RUNNING), runs, NOW)).toBe(false);
  expect(isStoppedDraftTurn(turn(3, TurnState.RUNNING), runs, NOW + 60 * 60 * 1000)).toBe(true);
});

test("차례를 남기지 못한 실행만 잃은 것으로 보고, 막 끝난 실행은 기다린다", () => {
  const runs: WorkflowRun[] = [
    run(1, "a", "completed"),
    run(2, "a", "completed"),
    run(3, "a", "completed", "2026-01-01T00:09:50Z"),
    run(4, "b", "completed"),
  ];
  expect(
    getRunsWithoutReply(runs, "a", [turn(1, TurnState.DONE)], NOW).map((found) => found.id),
  ).toEqual([2]);
});

test("주소의 대화 id 는 새 대화 id 모양만 받는다", () => {
  expect(readDraftThreadId("mjk3x1a2")).toBe("mjk3x1a2");
  expect(readDraftThreadId("../a")).toBeNull();
  expect(readDraftThreadId(null)).toBeNull();
});
