import type { StageCount } from "@/features/dashboard/utils/flow-stage";
import { expect, test } from "vitest";

import { findFlowStage, countIssuesByStage } from "./flow-stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import { Stage } from "@/features/dashboard/types/stage";
import type { Issue } from "@/types/github/issue";

function card(number: number, state: IssueCard["state"]): IssueCard {
  return { issue: { number, title: `이슈${number}` } as Issue, pullRequest: null, state };
}

test("주소의 단계 이름은 흐름에 있는 단계만 받는다", (): void => {
  expect(findFlowStage("work")).toBe(Stage.WORK);
  expect(findFlowStage("closed")).toBe(Stage.CLOSED);
  expect(findFlowStage("person")).toBeNull();
  expect(findFlowStage("없는단계")).toBeNull();
  expect(findFlowStage(undefined)).toBeNull();
});

test("흐름 순서대로 단계마다 이슈 수를 세고, 흐름 밖 단계의 이슈는 세지 않는다", (): void => {
  const counts: StageCount[] = countIssuesByStage([
    card(1, { progress: Progress.WAITING, stage: Stage.TEST }),
    card(2, { progress: Progress.WAITING, stage: Stage.TEST }),
    card(3, { progress: Progress.WAITING, stage: Stage.CLOSED }),
    card(4, {
      progress: Progress.NEEDS_PERSON,
      stage: Stage.PERSON,
      cause: PersonCause.NOT_STARTED,
    }),
  ]);
  expect(counts.map((item: StageCount): Stage => item.stage)).toEqual([Stage.QUEUE, Stage.WORK, Stage.TEST, Stage.REVIEW, Stage.CI, Stage.MERGE, Stage.CLOSED]);
  expect(counts.map((item: StageCount): number => item.count)).toEqual([0, 0, 2, 0, 0, 0, 1]);
});
