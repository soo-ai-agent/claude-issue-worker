// 이슈가 지나는 단계를 순서대로 늘어놓고, 끝난 단계와 지금 단계를 표시한다
import styles from "@/features/dashboard/components/stage-flow.module.css";
import { PersonCause, Progress, Stage, type StageState } from "@/features/dashboard/types";
import { FLOW_STAGES, MODULE_TEXT, STAGE_TEXT } from "@/features/dashboard/utils/stage";

const PROGRESS_TEXT: Record<Progress, string> = {
  [Progress.RUNNING]: "도는 중",
  [Progress.WAITING]: "기다리는 중",
  [Progress.NEEDS_PERSON]: "사람 확인",
  [Progress.LIMITED]: "한도로 쉼",
};

// 사람을 기다리며 멈춘 이슈가 어느 단계에서 멈췄나. 까닭만으로 단계를 알 수 없는 것은 적지 않는다
const STAGE_BY_CAUSE: Partial<Record<PersonCause, Stage>> = {
  [PersonCause.NOT_STARTED]: Stage.QUEUE,
  [PersonCause.QUESTION]: Stage.QUEUE,
  [PersonCause.WORKING_TOO_LONG]: Stage.WORK,
  [PersonCause.NO_CHANGE]: Stage.WORK,
  [PersonCause.WORK_FAILED]: Stage.WORK,
  [PersonCause.FORBIDDEN_FILES]: Stage.WORK,
  [PersonCause.TEST_ROUNDS]: Stage.TEST,
  [PersonCause.TEST_UNKNOWN]: Stage.TEST,
  [PersonCause.TEST_BY_PERSON]: Stage.TEST,
  [PersonCause.SETTINGS_MISSING]: Stage.TEST,
  [PersonCause.REVIEW_ROUNDS]: Stage.REVIEW,
  [PersonCause.REVIEW_UNKNOWN]: Stage.REVIEW,
  [PersonCause.CI_ROUNDS]: Stage.CI,
  [PersonCause.MERGE_FAILED]: Stage.MERGE,
};

interface StageFlowProps {
  state: StageState;
  // 코멘트까지 읽어 좁힌 멈춘 까닭. 없으면 라벨만 본 까닭(state.cause)으로 멈춘 단계를 찾는다
  cause?: PersonCause;
  // 단계마다 몇 번 돌았나
  rounds: Partial<Record<Stage, number>>;
}

export function StageFlow({ state, cause, rounds }: StageFlowProps) {
  const currentStage = findCurrentStage(state, cause);
  return (
    <ol className={styles.flow}>
      {FLOW_STAGES.map((stage, index) => {
        const isCurrent = stage === currentStage;
        const roundCount = rounds[stage] ?? 0;
        return (
          <li
            key={stage}
            className={styles.step}
            data-state={getStepState(stage, currentStage)}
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

// 사람을 기다리며 멈춘 이슈는 멈춘 단계가 지금 단계다. 어디서 멈췄는지 모르면 「사람 확인 필요」 그대로다
function findCurrentStage(state: StageState, cause: PersonCause | undefined): Stage {
  if (state.progress !== Progress.NEEDS_PERSON) {
    return state.stage;
  }
  const haltedStage = STAGE_BY_CAUSE[cause ?? state.cause];
  return haltedStage ?? state.stage;
}

function getStepState(stage: Stage, currentStage: Stage): string {
  if (stage === currentStage) {
    return "current";
  }
  // 「사람 확인 필요」는 이 줄에 없는 단계라 -1 이 되고, 그러면 끝난 단계가 하나도 없는 것으로 보인다
  const currentIndex = FLOW_STAGES.indexOf(currentStage);
  return FLOW_STAGES.indexOf(stage) < currentIndex ? "done" : "todo";
}
