import type { JSX } from "react";
import { Link } from "react-router-dom";

import { issuePath } from "@/config/dashboard";
import type { IssueCard, Stage } from "@/features/dashboard/types/stage";
import { FLOW_STAGES, MODULE_TEXT, STAGE_DESCRIPTION, STAGE_TEXT } from "@/features/dashboard/utils/stage";
import styles from "@styles/features/dashboard/components/automation-flow.module.css";

function FlowStep({ stage, cards }: { stage: Stage; cards: readonly IssueCard[] }): JSX.Element {
  const stageCards: IssueCard[] = cards.filter((card: IssueCard) => card.state.stage === stage);
  return (
    <li className={styles.step} data-busy={stageCards.length > 0}>
      <span className={styles.module}>{MODULE_TEXT[stage]}</span>
      <h4 className={styles.stage}>{STAGE_TEXT[stage]} <span className={styles.count}>{stageCards.length}</span></h4>
      <p className={styles.description}>{STAGE_DESCRIPTION[stage]}</p>
      <ul className={styles.issues}>
        {stageCards.map((card: IssueCard) => (
          <li key={card.issue.number}>
            <Link to={issuePath(card.issue.number, "overview")} data-progress={card.state.progress}>
              #{card.issue.number} {card.issue.title}
            </Link>
          </li>
        ))}
      </ul>
    </li>
  );
}

/** 이슈가 지나는 단계마다 누가 무엇을 하는지와, 지금 그 단계에 있는 이슈를 그립니다. */
export function AutomationFlow({ cards }: { cards: readonly IssueCard[] }): JSX.Element {
  return (
    <ol className={styles.flow}>
      {FLOW_STAGES.map((stage: Stage) => (
        <FlowStep key={stage} stage={stage} cards={cards} />
      ))}
    </ol>
  );
}
