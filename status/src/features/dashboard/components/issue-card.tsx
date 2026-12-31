import type { JSX } from "react";
import { Link } from "react-router-dom";

import { getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/issue-card.module.css";
import { type IssueCard as IssueCardData, PersonCause, Progress, Stage } from "@/features/dashboard/types";
import type { PersonGuide } from "@/features/dashboard/utils/person-guide-text";
import { makeStageSentence } from "@/features/dashboard/utils/stage";

interface IssueCardProps {
  card: IssueCardData;
  guide?: PersonGuide;
}

export function IssueCard({ card, guide }: IssueCardProps): JSX.Element {
  const { issue, state }: IssueCardData = card;
  const progress: Progress = guide?.cause === PersonCause.REPLIED ? Progress.WAITING : state.progress;
  return (
    <Link className={styles.card} to={getIssuePath(issue.number, "overview")} data-progress={progress}>
      <span className={styles.number}>
        #{issue.number}
        {progress === Progress.NEEDS_PERSON ? <span className={styles.flag}>사람 확인</span> : <></>}
        {progress === Progress.LIMITED ? <span className={styles.flag}>한도로 쉼</span> : <></>}
      </span>
      <span className={styles.title}>{issue.title}</span>
      {state.stage !== Stage.CLOSED ? <span className={styles.sentence}>{guide?.whatHappened ?? makeStageSentence(state)}</span> : <></>}
    </Link>
  );
}
