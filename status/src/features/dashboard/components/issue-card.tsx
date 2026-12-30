// 이슈 하나를 번호, 제목, 지금 하는 일로 줄여 보여 주는 카드
import { Link } from "react-router-dom";

import { getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/issue-card.module.css";
import { type IssueCard as IssueCardData, Progress, Stage } from "@/features/dashboard/types";
import { makeStageSentence } from "@/features/dashboard/utils/stage";

interface IssueCardProps {
  card: IssueCardData;
  // 코멘트까지 읽어 고른 「무슨 일」 문장. 없으면 라벨만 보고 문장을 만든다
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
