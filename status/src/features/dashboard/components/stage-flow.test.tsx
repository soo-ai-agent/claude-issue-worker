import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";

import { StageFlow } from "@/features/dashboard/components/stage-flow";
import { PersonCause, Progress, Stage, type StageState } from "@/features/dashboard/types";

// 지금 단계로 표시한 칸. 예: 「<a … aria-current="step">…</a>」
const CURRENT_STEP = /<a[^>]*aria-current="step"[^>]*>(.*?)<\/a>/;

// 지금 단계로 표시한 칸의 글. 표시한 칸이 없으면 null 이다
function readCurrentStep(state: StageState, cause?: PersonCause): string | null {
  const html = renderToString(
    <MemoryRouter>
      <StageFlow state={state} cause={cause} issueNumber={11} />
    </MemoryRouter>,
  );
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
  expect(testStep).toContain("내가 할 일");

  // 까닭을 넘겨받지 못하면 라벨만 본 까닭으로 찾는다
  expect(readCurrentStep(makeStoppedState(PersonCause.NOT_STARTED))).toContain("시작 전");
  // 멈춤 라벨만으로는 어느 단계에서 멈췄는지 알 수 없어 아무 단계도 표시하지 않는다
  expect(readCurrentStep(halted)).toBeNull();
  // 답을 남긴 뒤에는 일꾼이 다시 시작하기를 기다리는 중이라 「내가 할 일」이라고 적지 않는다
  const repliedStep = readCurrentStep(halted, PersonCause.REPLIED);
  expect(repliedStep).toContain("작업");
  expect(repliedStep).toContain("기다리는 중");
});

test("지금 칸에는 지금 상태를 적는다. 병합만 남은 이슈는 「내가 할 일」이다", () => {
  const running: StageState = {
    progress: Progress.RUNNING,
    stage: Stage.TEST,
    since: "2026-01-01T00:00:00Z",
  };
  expect(readCurrentStep(running)).toContain("도는 중");

  const waitingForMerge: StageState = { progress: Progress.WAITING, stage: Stage.MERGE };
  const mergeStep = readCurrentStep(waitingForMerge);
  expect(mergeStep).toContain("병합 대기");
  expect(mergeStep).toContain("내가 할 일");

  // 닫힌 이슈는 이름이 곧 상태라 더 적지 않는다
  const closed: StageState = { progress: Progress.WAITING, stage: Stage.CLOSED };
  expect(readCurrentStep(closed)?.trim()).toBe("닫힘");
});
