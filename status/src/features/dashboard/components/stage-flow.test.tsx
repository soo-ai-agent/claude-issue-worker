import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";

import { StageFlow } from "@/features/dashboard/components/stage-flow";
import { PersonCause, Progress, Stage, type StageState } from "@/features/dashboard/types";

// 지금 단계로 표시한 칸. 예: 「<li … aria-current="step">…</li>」
const CURRENT_STEP = /<li[^>]*aria-current="step"[^>]*>(.*?)<\/li>/;

// 지금 단계로 표시한 칸의 글. 표시한 칸이 없으면 null 이다
function readCurrentStep(state: StageState, cause?: PersonCause): string | null {
  const html = renderToString(<StageFlow state={state} cause={cause} rounds={{}} />);
  const match = CURRENT_STEP.exec(html);
  if (match === null) {
    return null;
  }
  const withoutComments = match[1].replace(/<!--.*?-->/g, "");
  return withoutComments.replace(/<[^>]+>/g, " ");
}

function makeStoppedState(cause: PersonCause): StageState {
  return { progress: Progress.NEEDS_PERSON, stage: Stage.PERSON, cause };
}

test("사람을 기다리며 멈춘 이슈는 멈춘 단계를 지금 단계로 표시한다", () => {
  const halted = makeStoppedState(PersonCause.HALTED);
  const testStep = readCurrentStep(halted, PersonCause.TEST_ROUNDS);
  expect(testStep).toContain("테스트");
  expect(testStep).toContain("사람 확인");

  // 까닭을 넘겨받지 못하면 라벨만 본 까닭으로 찾는다
  expect(readCurrentStep(makeStoppedState(PersonCause.NOT_STARTED))).toContain("시작 전");
  // 멈춤 라벨만으로는 어느 단계에서 멈췄는지 알 수 없어 아무 단계도 표시하지 않는다
  expect(readCurrentStep(halted)).toBeNull();
});
