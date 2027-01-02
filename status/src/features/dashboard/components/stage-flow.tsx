import type { JSX } from "react";
import { Link } from "react-router";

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

const STAGE_BY_CAUSE: Record<PersonCause, Stage> = {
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
  [PersonCause.REPLIED]: Stage.WORK,
  [PersonCause.HALTED]: Stage.PERSON,
  [PersonCause.MERGE]: Stage.PERSON,
  [PersonCause.LIMIT]: Stage.PERSON,
  [PersonCause.NEXT_FAILED]: Stage.PERSON,
  [PersonCause.CHECK_FAILED]: Stage.PERSON,
};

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
  cause?: PersonCause;
  issueNumber: number;
}

export function StageFlow({ state, cause, issueNumber }: StageFlowProps): JSX.Element {
  const currentStage: Stage = getCurrentStage(state, cause);
  const progress: Progress = getShownProgress(state, cause);
  return (
    <nav className={`${stepStyles.band} ${styles.flow}`} aria-label="진행 상황">
      <ol className={stepStyles.steps}>
        {FLOW_STAGES.map((stage: Stage): JSX.Element => {
          const isCurrent: boolean = stage === currentStage;
          const hasNote: boolean = isCurrent && stage !== Stage.CLOSED;
          return (
            <li key={stage}>
              <Link
                className={stepStyles.step}
                to={`/issues/${issueNumber}/${TAB_BY_STAGE[stage]}`}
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

function getShownProgress(state: StageState, cause: PersonCause | undefined): Progress {
  if (cause === PersonCause.REPLIED) {
    return Progress.WAITING;
  }
  return isPersonTurn(state) ? Progress.NEEDS_PERSON : state.progress;
}

function getCurrentStage(state: StageState, cause: PersonCause | undefined): Stage {
  if (state.progress !== Progress.NEEDS_PERSON) {
    return state.stage;
  }
  return STAGE_BY_CAUSE[cause ?? state.cause];
}
