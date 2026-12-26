import type { JSX } from "react";
import { Link } from "react-router-dom";

import { getIssuePath } from "@/config/paths";
import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard as IssueCardData } from "@/features/dashboard/types/issue-card";
import { Progress } from "@/features/dashboard/types/progress";
import { makeStageSentence } from "@/features/dashboard/utils/stage";
import styles from "./issue-card.module.css";

const FLAG_TEXT: Partial<Record<Progress, string>> = {
  [Progress.NEEDS_PERSON]: "사람 확인",
  [Progress.LIMITED]: "한도로 쉼",
};

export function IssueCard({ card }: { card: IssueCardData }): JSX.Element {
  const flag: string | undefined = FLAG_TEXT[card.state.progress];
  return (
    <Link className={styles.card} to={getIssuePath(card.issue.number, "overview")} data-progress={card.state.progress}>
      <span className={styles.number}>
        #{card.issue.number}
        {flag === undefined ? null : <span className={styles.flag}>{flag}</span>}
      </span>
      <span className={styles.title}>{card.issue.title}</span>
      {card.state.stage === Stage.CLOSED ? null : <span className={styles.sentence}>{makeStageSentence(card.state)}</span>}
    </Link>
  );
}
