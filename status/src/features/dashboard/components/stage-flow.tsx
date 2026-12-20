import type { JSX } from "react";

import { Progress, Stage, type StageState } from "@/features/dashboard/types/stage";
import { FLOW_STAGES, MODULE_TEXT, STAGE_TEXT } from "@/features/dashboard/utils/stage";
import styles from "@styles/features/dashboard/components/stage-flow.module.css";

// 지금 단계의 진행 상태를 색뿐 아니라 글자로도 알린다
const PROGRESS_TEXT: Record<Progress, string> = {
  [Progress.RUNNING]: "도는 중",
  [Progress.WAITING]: "기다리는 중",
  [Progress.NEEDS_PERSON]: "사람 확인",
  [Progress.LIMITED]: "한도로 쉼",
};

function progressText(stage: Stage, state: StageState): string | null {
  if (stage !== state.stage || stage === Stage.CLOSED) {
    return null;
  }
  return ` · ${PROGRESS_TEXT[state.progress]}`;
}

function stepState(stage: Stage, state: StageState): string {
  const stageIndex: number = FLOW_STAGES.indexOf(stage);
  const currentIndex: number = FLOW_STAGES.indexOf(state.stage);
  if (stageIndex === currentIndex) {
    return "current";
  }
  // 사람 확인이 필요한 이슈는 순서도에 없는 단계라 어디까지 왔는지 알 수 없다
  if (currentIndex === -1 || stageIndex > currentIndex) {
    return "todo";
  }
  return "done";
}

/** 이슈가 지나는 단계를 순서대로 그리고, 지금 있는 단계를 표시합니다. */
export function StageFlow(
  { state, rounds }: { state: StageState; rounds: Partial<Record<Stage, number>> },
): JSX.Element {
  return (
    <>
      <ol className={styles.flow}>
        {FLOW_STAGES.map((stage: Stage, index: number) => (
          <li
            key={stage}
            className={styles.step}
            data-state={stepState(stage, state)}
            data-progress={state.progress}
            aria-current={stage === state.stage ? "step" : "false"}
          >
            <span className={styles.number} aria-hidden="true">{index + 1}</span>
            <span className={styles.text}>
              <span className={styles.stage}>{STAGE_TEXT[stage]}</span>
              <span className={styles.module}>
                {MODULE_TEXT[stage]}
                {(rounds[stage] ?? 0) > 0 ? <> · <span className="data-muted">{rounds[stage]}회</span></> : null}
                {progressText(stage, state)}
              </span>
            </span>
          </li>
        ))}
      </ol>
      <p className={styles.note}>테스트, 리뷰, CI 가 실패하면 작업으로 돌아가요. 사용량 한도에 걸리면 리셋 뒤 이어서 돌아요.</p>
    </>
  );
}
