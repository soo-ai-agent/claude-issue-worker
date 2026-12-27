// 이슈가 지나는 단계를 순서대로 늘어놓고, 끝난 단계와 지금 단계를 표시한다
import styles from "@/features/dashboard/components/stage-flow.module.css";
import { Progress, Stage, type StageState } from "@/features/dashboard/types";
import { FLOW_STAGES, MODULE_TEXT, STAGE_TEXT } from "@/features/dashboard/utils/stage";

const PROGRESS_TEXT: Record<Progress, string> = {
  [Progress.RUNNING]: "도는 중",
  [Progress.WAITING]: "기다리는 중",
  [Progress.NEEDS_PERSON]: "사람 확인",
  [Progress.LIMITED]: "한도로 쉼",
};

interface StageFlowProps {
  state: StageState;
  // 단계마다 몇 번 돌았나
  rounds: Partial<Record<Stage, number>>;
}

export function StageFlow({ state, rounds }: StageFlowProps) {
  return (
    <ol className={styles.flow}>
      {FLOW_STAGES.map((stage, index) => {
        const isCurrent = stage === state.stage;
        const roundCount = rounds[stage] ?? 0;
        return (
          <li
            key={stage}
            className={styles.step}
            data-state={getStepState(stage, state.stage)}
            data-progress={state.progress}
            aria-current={isCurrent ? "step" : "false"}
          >
            <span className={styles.number} aria-hidden="true">
              {index + 1}
            </span>
            <span className={styles.text}>
              <span className={styles.stage}>{STAGE_TEXT[stage]}</span>
              <span className={styles.module}>
                {MODULE_TEXT[stage]}
                {roundCount > 0 && (
                  <>
                    {" "}
                    · <span className="data-muted">{roundCount}회</span>
                  </>
                )}
                {isCurrent && stage !== Stage.CLOSED && ` · ${PROGRESS_TEXT[state.progress]}`}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function getStepState(stage: Stage, currentStage: Stage): string {
  if (stage === currentStage) {
    return "current";
  }
  // 「사람 확인 필요」는 이 줄에 없는 단계라 -1 이 되고, 그러면 끝난 단계가 하나도 없는 것으로 보인다
  const currentIndex = FLOW_STAGES.indexOf(currentStage);
  return FLOW_STAGES.indexOf(stage) < currentIndex ? "done" : "todo";
}
