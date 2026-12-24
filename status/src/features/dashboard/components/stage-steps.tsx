import type { JSX } from "react";
import { Link } from "react-router-dom";

import { issuesFlowStagePath } from "@/config/dashboard";
import type { IssueCard, Stage } from "@/features/dashboard/types/stage";
import { type StageCount, stageCounts } from "@/features/dashboard/utils/flow-stage";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import styles from "@styles/features/dashboard/components/stage-steps.module.css";

/**
 * 흐름의 단계를 한 줄로 늘어놓고 단계마다 지금 있는 이슈 수를 보여 줍니다. 단계를 누르면 그 단계의 화면으로 가요.
 *
 * @param current - 지금 보고 있는 단계. 홈처럼 고른 단계가 없으면 넘기지 않아요.
 */
export function StageSteps({ cards, current }: { cards: readonly IssueCard[]; current?: Stage }): JSX.Element {
  return (
    <nav aria-label="이슈가 지나는 단계">
      <ol className={styles.steps}>
        {stageCounts(cards).map(({ stage, count }: StageCount) => (
          <li key={stage}>
            <Link
              className={styles.step}
              to={issuesFlowStagePath(stage)}
              data-busy={count > 0}
              aria-current={stage === current ? "page" : undefined}
            >
              <span className={styles.name}>{STAGE_TEXT[stage]} </span>
              <span className={styles.count}>{count}<span className="sr-only">개</span></span>
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
