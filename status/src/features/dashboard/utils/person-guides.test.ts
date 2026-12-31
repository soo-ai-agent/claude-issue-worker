import type { PersonTodoItem } from "@/features/dashboard/utils/person-guides";
import { expect, test } from "vitest";

import { makePersonTodoItems } from "./person-guides";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import type { Issue } from "@/types/github/issue";

function card(number: number, state: IssueCard["state"]): IssueCard {
  return { issue: { number, title: `이슈${number}` } as Issue, pullRequest: null, state };
}

function guideOf(cause: PersonCause): PersonGuideWithReason {
  const guide = { cause, whatHappened: "", steps: [], actions: [] };
  return { guide, reasonComment: null, reason: null };
}

test("내가 할 일은 멈춘 이슈와 병합 대기만 담고, 답을 남겨 기다리는 이슈는 뺀다", (): void => {
  const halted: StageState = {
    progress: Progress.NEEDS_PERSON,
    stage: Stage.PERSON,
    cause: PersonCause.HALTED,
  };
  const cards: IssueCard[] = [card(1, { progress: Progress.WAITING, stage: Stage.MERGE }), card(2, halted), card(3, halted), card(4, { progress: Progress.WAITING, stage: Stage.QUEUE })];
  const guides: Map<number, PersonGuideWithReason> = new Map([
    [1, guideOf(PersonCause.MERGE)],
    [2, guideOf(PersonCause.REPLIED)],
    [3, guideOf(PersonCause.TEST_ROUNDS)],
  ]);

  const items: PersonTodoItem[] = makePersonTodoItems(cards, guides);
  expect(items.map((item: PersonTodoItem): number => item.card.issue.number)).toEqual([3, 1]);
});
