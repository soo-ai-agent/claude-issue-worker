import { Link } from "react-router-dom";

import { getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/issue-card.module.css";
import { type IssueCard as IssueCardData, Progress, Stage } from "@/features/dashboard/types";
import { makeStageSentence } from "@/features/dashboard/utils/stage";

interface IssueCardProps {
  card: IssueCardData;
  sentence?: string;
}

export function IssueCard({ card, sentence }: IssueCardProps) {
  const { issue, state } = card;
  return (
    <Link
      className={styles.card}
      to={getIssuePath(issue.number, "overview")}
      data-progress={state.progress}
    >
      <span className={styles.number}>
        #{issue.number}
        {state.progress === Progress.NEEDS_PERSON && <span className={styles.flag}>사람 확인</span>}
        {state.progress === Progress.LIMITED && <span className={styles.flag}>한도로 쉼</span>}
      </span>
      <span className={styles.title}>{issue.title}</span>
      {state.stage !== Stage.CLOSED && (
        <span className={styles.sentence}>{sentence ?? makeStageSentence(state)}</span>
      )}
    </Link>
  );
}
