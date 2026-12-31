import type { DraftSummary } from "@/features/dashboard/utils/draft-threads";
import { expect, test } from "vitest";

import { DraftState, makeDraftSummaries } from "./draft-threads";
import type { Thread } from "@/types/thread";
import type { Turn } from "@/types/turn";
import { TurnState } from "@/types/turn-state";
import type { WorkflowRun } from "@/types/github/workflow-run";

const NOW: number = Date.parse("2026-01-01T00:10:00Z");
const DRAFT: string = "<issue>\n# 배송비 추가\n## 완료 기준\n- [ ] 0원은 0\n- [ ] 5만 원 이상은 무료\n</issue>";

function turn(run: number, state: TurnState, reply: string = "", at: string = "2026-01-01T00:00:00Z"): Turn {
  return { run, at, prompt: "배송비 넣어 주세요", state, reply, activity: "" };
}

function thread(id: string, turns: Turn[], issue?: number): Thread {
  return { id, title: "배송비 넣어 주세요", turns, ...(issue === undefined ? {} : { issue }) };
}

test("대화마다 상태와 이름, 완료 기준 수를 정하고 최근 순으로 둔다", (): void => {
  const runs: WorkflowRun[] = [
    {
      id: 9,
      name: "claude-workspace",
      path: "",
      display_title: "claude-workspace _issue-draft/q",
      status: "queued",
      conclusion: null,
      run_started_at: "",
      updated_at: "",
      html_url: "",
    },
  ];
  const summaries: DraftSummary[] = makeDraftSummaries(
    [
      thread("asking", [turn(1, TurnState.DONE, "무엇을 할까요?")]),
      thread("ready", [turn(2, TurnState.DONE, DRAFT, "2026-01-01T00:05:00Z")]),
      thread("filed", [turn(3, TurnState.DONE, DRAFT)], 12),
      thread("stopped", [turn(4, TurnState.FAILED)]),
      thread("q", [turn(5, TurnState.DONE, DRAFT)]),
      thread("empty", []),
    ],
    runs,
    NOW,
  );
  expect(summaries.map((s: DraftSummary): string[] => [s.id, s.state])).toEqual([
    ["ready", DraftState.READY],
    ["asking", DraftState.ASKING],
    ["filed", DraftState.HAS_ISSUE],
    ["stopped", DraftState.STOPPED],
    ["q", DraftState.ANSWERING],
  ]);
  expect(summaries[0]).toMatchObject({
    label: "배송비 추가",
    checklistCount: 2,
    turnCount: 1,
    issueNumber: null,
  });
  expect(summaries[1].label).toBe("배송비 넣어 주세요");
  expect(summaries[2].issueNumber).toBe(12);
});
