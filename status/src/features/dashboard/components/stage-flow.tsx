// 이슈가 지나는 단계를 순서대로 늘어놓고 지금 단계를 표시한다.
// 칸의 모양과 칸 사이 화살표는 홈의 「이슈가 지나는 순서」(stage-steps)와 같다
import { Link } from "react-router-dom";

import { getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/stage-flow.module.css";
import stepStyles from "@/features/dashboard/components/stage-steps.module.css";
import { PersonCause, Progress, Stage, type StageState } from "@/features/dashboard/types";
import { FLOW_STAGES, STAGE_TEXT, isPersonTurn } from "@/features/dashboard/utils/stage";

const PROGRESS_TEXT: Record<Progress, string> = {
  [Progress.RUNNING]: "도는 중",
  [Progress.WAITING]: "기다리는 중",
  [Progress.NEEDS_PERSON]: "내가 할 일",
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
  // 사람이 답하면 착수는 어디서 멈췄든 일꾼을 다시 띄운다
  [PersonCause.REPLIED]: Stage.WORK,
};

// 단계를 누르면 이 이슈에서 그 단계의 결과를 보여 주는 탭이 열린다
const TAB_BY_STAGE: Record<Stage, string> = {
  [Stage.QUEUE]: "body",
  [Stage.WORK]: "work",
  [Stage.TEST]: "test",
  [Stage.REVIEW]: "review",
  [Stage.CI]: "pr",
  [Stage.MERGE]: "pr",
  [Stage.CLOSED]: "pr",
  [Stage.PERSON]: "overview",
};

interface StageFlowProps {
  state: StageState;
  // 코멘트까지 읽어 좁힌 멈춘 까닭. 없으면 라벨만 본 까닭(state.cause)으로 멈춘 단계를 찾는다
  cause?: PersonCause;
  issueNumber: number;
}

export function StageFlow({ state, cause, issueNumber }: StageFlowProps) {
  const currentStage = findCurrentStage(state, cause);
  const progress = findShownProgress(state, cause);
  return (
    <nav className={`${stepStyles.band} ${styles.flow}`} aria-label="진행 상황">
      <ol className={stepStyles.steps}>
        {FLOW_STAGES.map((stage) => {
          const isCurrent = stage === currentStage;
          // 닫힌 이슈는 「닫힘」이라는 이름이 곧 상태라 더 적지 않는다
          const hasNote = isCurrent && stage !== Stage.CLOSED;
          return (
            <li key={stage}>
              <Link
                className={stepStyles.step}
                to={getIssuePath(issueNumber, TAB_BY_STAGE[stage])}
                data-busy={isCurrent}
                data-progress={isCurrent ? progress : undefined}
                aria-current={isCurrent ? "step" : undefined}
              >
                <span className={`${stepStyles.name} ${styles.name}`}>{STAGE_TEXT[stage]} </span>
                <span className={styles.note}>{hasNote && PROGRESS_TEXT[progress]}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function findShownProgress(state: StageState, cause: PersonCause | undefined): Progress {
  // 답을 남긴 뒤에는 일꾼이 다시 시작하기를 기다리는 중이라 「내가 할 일」이라고 적지 않는다
  if (cause === PersonCause.REPLIED) {
    return Progress.WAITING;
  }
  // 병합만 남은 이슈도 사람 차례라 멈춘 이슈와 같은 글과 색으로 알린다
  return isPersonTurn(state) ? Progress.NEEDS_PERSON : state.progress;
}

// 사람을 기다리며 멈춘 이슈는 멈춘 단계가 지금 단계다. 어디서 멈췄는지 모르면 띠에 없는 「사람 확인 필요」 그대로라
// 아무 칸도 표시하지 않는다. 그때는 띠 아래의 할 일 안내가 무슨 일인지 말한다
function findCurrentStage(state: StageState, cause: PersonCause | undefined): Stage {
  if (state.progress !== Progress.NEEDS_PERSON) {
    return state.stage;
  }
  const haltedStage = STAGE_BY_CAUSE[cause ?? state.cause];
  return haltedStage ?? state.stage;
}
