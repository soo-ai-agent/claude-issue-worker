import type { JSX } from "react";
import { Link } from "react-router-dom";

import { ISSUES_PERSON_PATH, getFlowStagePath } from "@/config/paths";
import { IssueCard } from "@/features/dashboard/components/issue-card";
import type { FlowColumnView } from "@/features/dashboard/types/flow-column-view";
import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard as IssueCardData } from "@/features/dashboard/types/issue-card";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import styles from "./flow-board.module.css";

export function FlowColumn({ column }: { readonly column: FlowColumnView }): JSX.Element {
  const stagePath: string = column.stage === Stage.PERSON ? ISSUES_PERSON_PATH : getFlowStagePath(column.stage);
  return (
    <section className={styles.column} aria-label={`${STAGE_TEXT[column.stage]} ${column.totalCount}개`}>
      <h3><Link to={stagePath}>{STAGE_TEXT[column.stage]}</Link> <span className={styles.count}>{column.totalCount}</span></h3>
      {column.totalCount === 0 ? <p className={styles.none}>없음</p> : null}
      {column.cards.map((card: IssueCardData): JSX.Element => <IssueCard key={card.issue.number} card={card} />)}
      {column.totalCount > column.cards.length
        ? <Link className={styles.more} to={getFlowStagePath(column.stage)}>모두 보기 (<span className="data">{column.totalCount}</span>)</Link>
        : null}
    </section>
  );
}
