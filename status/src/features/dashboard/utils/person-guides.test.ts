import { expect, test } from "vitest";

import { makePersonTodoItems } from "./person-guides";
import { PersonCause, Progress, Stage } from "@/features/dashboard/types";
import type { IssueCard, StageState } from "@/features/dashboard/types";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import type { Issue } from "@/types/github";

function card(number: number, state: IssueCard["state"]): IssueCard {
  return { issue: { number, title: `이슈${number}` } as Issue, pullRequest: null, state };
}

function guideOf(cause: PersonCause): PersonGuideWithReason {
  const guide = { cause, whatHappened: "", steps: [], actions: [] };
  return { guide, reasonComment: null, reason: null };
}

test("내가 할 일은 멈춘 이슈와 병합 대기만 담고, 답을 남겨 기다리는 이슈는 뺀다", () => {
  const halted: StageState = {
    progress: Progress.NEEDS_PERSON,
    stage: Stage.PERSON,
    cause: PersonCause.HALTED,
  };
  const cards = [card(1, { progress: Progress.WAITING, stage: Stage.MERGE }), card(2, halted), card(3, halted), card(4, { progress: Progress.WAITING, stage: Stage.QUEUE })];
  const guides = new Map([
    [1, guideOf(PersonCause.MERGE)],
    [2, guideOf(PersonCause.REPLIED)],
    [3, guideOf(PersonCause.TEST_ROUNDS)],
  ]);

  const items = makePersonTodoItems(cards, guides);
  expect(items.map((item) => item.card.issue.number)).toEqual([3, 1]);
});
