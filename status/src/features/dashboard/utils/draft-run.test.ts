import { expect, test } from "vitest";

import { findDraftProgressText, findUnfinishedDraftRun, readDraftThreadId, isAnsweringDraft, isStoppedDraftTurn, getRunsWithoutReply } from "./draft-run";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { Turn } from "@/types/turn";
import { TurnState } from "@/types/turn-state";

const NOW: number = Date.parse("2026-01-01T00:10:00Z");

function run(id: number, thread: string, status: string, updatedAt: string = "2026-01-01T00:05:00Z"): WorkflowRun {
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
  };
}

test("이 대화의 끝나지 않은 실행만 바쁜 실행으로 본다", (): void => {
  const runs: WorkflowRun[] = [run(1, "a", "completed"), run(2, "b", "queued")];
  expect(findUnfinishedDraftRun(runs, "a")).toBeNull();
  expect(findUnfinishedDraftRun(runs, "b")?.id).toBe(2);
});

test("실행이 끝났거나 너무 오래된 「하는 중」 차례는 멈춤이고 답하는 중이 아니다", (): void => {
  const runs: WorkflowRun[] = [run(1, "a", "completed"), run(2, "a", "in_progress")];
  expect(isStoppedDraftTurn(turn(1, TurnState.RUNNING), runs, NOW)).toBe(true);
  expect(isAnsweringDraft([turn(1, TurnState.RUNNING)], runs, NOW)).toBe(false);
  expect(isAnsweringDraft([turn(2, TurnState.RUNNING)], runs, NOW)).toBe(true);
  expect(isStoppedDraftTurn(turn(3, TurnState.RUNNING), runs, NOW)).toBe(false);
  expect(isStoppedDraftTurn(turn(3, TurnState.RUNNING), runs, NOW + 60 * 60 * 1000)).toBe(true);
});

test("차례를 남기지 못한 실행만 잃은 것으로 보고, 막 끝난 실행은 기다린다", (): void => {
  const runs: WorkflowRun[] = [run(1, "a", "completed"), run(2, "a", "completed"), run(3, "a", "completed", "2026-01-01T00:09:50Z"), run(4, "b", "completed")];
  expect(getRunsWithoutReply(runs, "a", [turn(1, TurnState.DONE)], NOW).map((found: WorkflowRun): number => found.id)).toEqual([2]);
});

test("주소의 대화 id 는 새 대화 id 모양만 받는다", (): void => {
  expect(readDraftThreadId("mjk3x1a2")).toBe("mjk3x1a2");
  expect(readDraftThreadId("../a")).toBeNull();
  expect(readDraftThreadId(null)).toBeNull();
});

test("보낸 말이 답으로 오기까지 지금 단계를 알려 준다", (): void => {
  const progress = { threadId: "a", now: NOW, turns: [], isSending: false, isWaiting: true };
  const getText = (runs: WorkflowRun[], changes = {}): string | null => findDraftProgressText({ ...progress, runs, ...changes });

  expect(getText([], { isSending: true })).toContain("1/4 단계");
  expect(getText([run(1, "b", "in_progress")])).toContain("실행을 만드는 중");
  expect(getText([run(1, "a", "queued")])).toContain("컴퓨터를 찾는 중");
  expect(getText([run(1, "a", "in_progress")])).toContain("3/4 단계");
  expect(getText([run(1, "a", "completed", "2026-01-01T00:09:50Z")])).toContain("답이 왔는지");
  expect(getText([run(1, "a", "completed")])).toContain("실행을 만드는 중");
});

test("답하는 차례가 보이면 단계를 겹쳐 적지 않고, 답한 뒤 남은 실행은 마무리로 적는다", (): void => {
  const progress = { threadId: "a", now: NOW, isSending: false, isWaiting: false };
  const runs: WorkflowRun[] = [run(1, "a", "in_progress")];
  const getText = (turns: Turn[]): string | null => findDraftProgressText({ ...progress, runs, turns });

  expect(getText([turn(1, TurnState.RUNNING)])).toBeNull();
  expect(getText([turn(1, TurnState.DONE)])).toContain("마무리");
  expect(findDraftProgressText({ ...progress, runs: [], turns: [] })).toBeNull();
});
