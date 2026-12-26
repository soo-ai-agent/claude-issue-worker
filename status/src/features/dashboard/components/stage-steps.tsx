import type { JSX } from "react";
import { Link } from "react-router-dom";

import { issuesFlowStagePath } from "@/config/paths";
import type { Stage } from "@/features/dashboard/types/stage";
import type { StageCount } from "@/features/dashboard/utils/flow-stage";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import styles from "./stage-steps.module.css";

export interface StageStepsProps {
  // 흐름 순서대로의 단계와 지금 그 단계에 있는 이슈 수
  readonly counts: readonly StageCount[];
  // 지금 보고 있는 단계. 홈처럼 고른 단계가 없으면 넘기지 않아요
  readonly current?: Stage;
}

/** 흐름의 단계를 한 줄로 늘어놓고 단계마다 지금 있는 이슈 수를 보여 줍니다. 단계를 누르면 그 단계의 화면으로 가요. */
export function StageSteps({ counts, current }: StageStepsProps): JSX.Element {
  return (
    <nav aria-label="이슈가 지나는 단계">
      <ol className={styles.steps}>
        {counts.map((stageCount: StageCount): JSX.Element => (
          <li key={stageCount.stage}>
            <Link
              className={styles.step}
              to={issuesFlowStagePath(stageCount.stage)}
              data-busy={stageCount.count > 0}
              aria-current={stageCount.stage === current ? "page" : undefined}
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
