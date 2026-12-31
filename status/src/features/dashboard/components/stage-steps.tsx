import type { JSX } from "react";
import { Link } from "react-router";

import { getFlowStagePath } from "@/config/paths";
import styles from "@/features/dashboard/components/stage-steps.module.css";
import type { Stage } from "@/features/dashboard/types/stage";
import type { StageCount } from "@/features/dashboard/utils/flow-stage";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import baseStyles from "@/components/ui/base.module.css";

interface StageStepsProps {
  stageCounts: StageCount[];
  currentStage?: Stage;
}

export function StageSteps({ stageCounts, currentStage }: StageStepsProps): JSX.Element {
  return (
    <nav className={styles.band} aria-label="이슈가 지나는 단계">
      <ol className={styles.steps}>
        {stageCounts.map(
          ({ stage, count }: StageCount): JSX.Element => (
            <li key={stage}>
              <Link className={styles.step} to={getFlowStagePath(stage)} data-busy={count > 0} aria-current={stage === currentStage ? "page" : undefined}>
                <span className={styles.name}>{STAGE_TEXT[stage]} </span>
                <span className={styles.count}>
                  {count}
                  <span className={baseStyles.srOnly}>개</span>
                </span>
              </Link>
            </li>
          ),
        )}
      </ol>
    </nav>
  );
}
