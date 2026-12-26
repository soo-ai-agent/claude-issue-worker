import { expect, test } from "vitest";

import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import type { Issue } from "@/types/github/issue";

import { flowStageOf, stageCounts } from "./flow-stage";

function card(number: number, state: IssueCard["state"]): IssueCard {
  return { issue: { number: number, title: `이슈${number}` } as Issue, pullRequest: null, state: state };
}

test("주소의 단계 이름은 흐름에 있는 단계만 받는다", () => {
  expect(flowStageOf("work")).toBe(Stage.WORK);
  expect(flowStageOf("closed")).toBe(Stage.CLOSED);
  // 사람 확인은 흐름 밖 단계라 따로 있는 「사람 확인 필요」 화면이 맡는다
  expect(flowStageOf("person")).toBeNull();
  expect(flowStageOf("없는단계")).toBeNull();
  expect(flowStageOf(undefined)).toBeNull();
});

test("흐름 순서대로 단계마다 이슈 수를 세고, 흐름 밖 단계의 이슈는 세지 않는다", () => {
  const counts = stageCounts([
    card(1, { progress: Progress.WAITING, stage: Stage.TEST }),
    card(2, { progress: Progress.WAITING, stage: Stage.TEST }),
    card(3, { progress: Progress.WAITING, stage: Stage.CLOSED }),
    card(4, { progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause: PersonCause.NOT_STARTED }),
  ]);
  expect(counts.map((item) => item.stage)).toEqual(
    [Stage.QUEUE, Stage.WORK, Stage.TEST, Stage.REVIEW, Stage.CI, Stage.MERGE, Stage.CLOSED],
  );
  expect(counts.map((item) => item.count)).toEqual([0, 0, 2, 0, 0, 0, 1]);
});
