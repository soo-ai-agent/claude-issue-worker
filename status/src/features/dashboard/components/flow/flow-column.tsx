import type { JSX } from "react";
import { Link } from "react-router-dom";

import { ISSUES_PERSON_PATH, issuesFlowStagePath } from "@/config/paths";
import { IssueCard } from "@/features/dashboard/components/issue-card";
import type { FlowColumnView } from "@/features/dashboard/types/flow-column-view";
import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard as IssueCardData } from "@/features/dashboard/types/issue-card";
import { STAGE_TEXT } from "@/features/dashboard/utils/stage";
import styles from "./flow-board.module.css";

/** 흐름 보드의 열 하나, 단계 이름과 그 단계의 이슈입니다. */
export function FlowColumn({ column }: { readonly column: FlowColumnView }): JSX.Element {
  return (
    <section className={styles.column} aria-label={`${STAGE_TEXT[column.stage]} ${column.count}개`}>
      {/* 열 이름을 누르면 그 단계가 하는 일과 그 단계의 이슈를 모두 보는 화면으로 간다. 사람 확인은 따로 있는 화면으로 */}
      <h3><Link to={column.stage === Stage.PERSON ? ISSUES_PERSON_PATH : issuesFlowStagePath(column.stage)}>{STAGE_TEXT[column.stage]}</Link> <span className={styles.count}>{column.count}</span></h3>
      {column.count === 0 ? <p className={styles.none}>없음</p> : null}
      {column.cards.map((card: IssueCardData): JSX.Element => <IssueCard key={card.issue.number} card={card} />)}
      {column.count > column.cards.length
        ? <Link className={styles.more} to={issuesFlowStagePath(column.stage)}>모두 보기 (<span className="data">{column.count}</span>)</Link>
        : null}
    </section>
  );
}
