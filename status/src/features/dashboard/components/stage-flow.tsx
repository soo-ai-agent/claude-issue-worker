import type { JSX } from "react";

import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { Progress } from "@/features/dashboard/types/progress";
import { FLOW_STAGES, MODULE_TEXT, STAGE_TEXT } from "@/features/dashboard/utils/stage";
import styles from "./stage-flow.module.css";

const PROGRESS_TEXT: Record<Progress, string> = {
  [Progress.RUNNING]: "도는 중",
  [Progress.WAITING]: "기다리는 중",
  [Progress.NEEDS_PERSON]: "사람 확인",
  [Progress.LIMITED]: "한도로 쉼",
};

function findProgressText(stage: Stage, state: StageState): string | null {
  if (stage !== state.stage || stage === Stage.CLOSED) {
    return null;
  }
  return ` · ${PROGRESS_TEXT[state.progress]}`;
}

function getStepState(stage: Stage, state: StageState): string {
  const stageIndex: number = FLOW_STAGES.indexOf(stage);
  const currentIndex: number = FLOW_STAGES.indexOf(state.stage);
  const isOutsideFlow: boolean = currentIndex === -1;
  if (stageIndex === currentIndex) {
    return "current";
  }
  if (isOutsideFlow || stageIndex > currentIndex) {
    return "todo";
  }
  return "done";
}

export function StageFlow({ state, rounds }: { readonly state: StageState; readonly rounds: Partial<Record<Stage, number>> }): JSX.Element {
  return (
    <ol className={styles.flow}>
      {FLOW_STAGES.map((stage: Stage, index: number): JSX.Element => (
        <li
          key={stage}
          className={styles.step}
          data-state={getStepState(stage, state)}
          data-progress={state.progress}
          aria-current={stage === state.stage ? "step" : "false"}
        >
          <span className={styles.number} aria-hidden="true">{index + 1}</span>
          <span className={styles.text}>
            <span className={styles.stage}>{STAGE_TEXT[stage]}</span>
            <span className={styles.module}>
              {MODULE_TEXT[stage]}
              {(rounds[stage] ?? 0) > 0 ? <> · <span className="data-muted">{rounds[stage]}회</span></> : null}
              {findProgressText(stage, state)}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
