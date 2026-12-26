import type { JSX } from "react";
import { Link } from "react-router-dom";

import { issuesFlowStagePath } from "@/config/paths";
import type { Stage } from "@/features/dashboard/types/stage";
import type { StageCount } from "@/features/dashboard/utils/flow-stage";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import styles from "./stage-steps.module.css";

export interface StageStepsProps {
  readonly stageCounts: readonly StageCount[];
  readonly currentStage?: Stage;
}

export function StageSteps({ stageCounts, currentStage }: StageStepsProps): JSX.Element {
  return (
    <nav aria-label="이슈가 지나는 단계">
      <ol className={styles.steps}>
        {stageCounts.map((stageCount: StageCount): JSX.Element => (
          <li key={stageCount.stage}>
            <Link
              className={styles.step}
              to={issuesFlowStagePath(stageCount.stage)}
              data-busy={stageCount.count > 0}
              aria-current={stageCount.stage === currentStage ? "page" : undefined}
            >
              <span className={styles.name}>{STAGE_TEXT[stageCount.stage]} </span>
              <span className={styles.count}>{stageCount.count}<span className="sr-only">개</span></span>
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
