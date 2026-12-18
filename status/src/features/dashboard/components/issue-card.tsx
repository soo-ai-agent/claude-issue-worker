import type { JSX } from "react";
import { Link } from "react-router-dom";

import { issuePath } from "@/config/dashboard";
import type { IssueCard as IssueCardData } from "@/features/dashboard/types/stage";
import { stageSentence } from "@/features/dashboard/utils/stage";
import styles from "@styles/features/dashboard/components/issue-card.module.css";

export function IssueCard({ card }: { card: IssueCardData }): JSX.Element {
  return (
    <Link className={styles.card} to={issuePath(card.issue.number, "overview")} data-progress={card.state.progress}>
      <span className={styles.number}>#{card.issue.number}</span>
      <span className={styles.title}>{card.issue.title}</span>
      <span className={styles.sentence}>{stageSentence(card.state)}</span>
    </Link>
  );
}
