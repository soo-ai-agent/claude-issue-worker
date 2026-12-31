import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, test } from "vitest";

import { StageFlow } from "@/features/dashboard/components/stage-flow";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import { Progress } from "@/features/dashboard/types/progress";
import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";

// 예: 「<a … aria-current="step">…</a>」
const CURRENT_STEP: RegExp = /<a[^>]*aria-current="step"[^>]*>(.*?)<\/a>/;

function readCurrentStep(state: StageState, cause?: PersonCause): string | null {
  const html: string = renderToString(
    <MemoryRouter>
      <StageFlow state={state} cause={cause} issueNumber={11} />
    </MemoryRouter>,
  );
  const match: RegExpExecArray | null = CURRENT_STEP.exec(html);
  if (match === null) {
    return null;
  }
  const withoutComments: string = match[1].replace(/<!--.*?-->/g, "");
  return withoutComments.replace(/<[^>]+>/g, " ");
}

function makeStoppedState(cause: PersonCause): StageState {
  return { progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause };
}

test("사람을 기다리며 멈춘 이슈는 멈춘 단계를 지금 단계로 표시한다", (): void => {
  const halted: StageState = makeStoppedState(PersonCause.HALTED);
  const testStep: string | null = readCurrentStep(halted, PersonCause.TEST_ROUNDS);
  expect(testStep).toContain("테스트");
  expect(testStep).toContain("내가 할 일");

  expect(readCurrentStep(makeStoppedState(PersonCause.NOT_STARTED))).toContain("시작 전");
  expect(readCurrentStep(halted)).toBeNull();
  const repliedStep: string | null = readCurrentStep(halted, PersonCause.REPLIED);
  expect(repliedStep).toContain("작업");
  expect(repliedStep).toContain("기다리는 중");
});

test("지금 칸에는 지금 상태를 적는다. 병합만 남은 이슈는 「내가 할 일」이다", (): void => {
  const running: StageState = {
    progress: Progress.RUNNING,
    stage: Stage.TEST,
    since: "2026-01-01T00:00:00Z",
  };
  expect(readCurrentStep(running)).toContain("도는 중");

  const waitingForMerge: StageState = { progress: Progress.WAITING, stage: Stage.MERGE };
  const mergeStep: string | null = readCurrentStep(waitingForMerge);
  expect(mergeStep).toContain("병합 대기");
  expect(mergeStep).toContain("내가 할 일");

  const closed: StageState = { progress: Progress.WAITING, stage: Stage.CLOSED };
  expect(readCurrentStep(closed)?.trim()).toBe("닫힘");
});
