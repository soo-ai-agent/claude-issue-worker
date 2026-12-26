import type { JSX } from "react";
import { Link } from "react-router-dom";

import { issuePath } from "@/config/paths";
import { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard as IssueCardData } from "@/features/dashboard/types/issue-card";
import { Progress } from "@/features/dashboard/types/progress";
import { stageSentence } from "@/features/dashboard/utils/stage";
import styles from "./issue-card.module.css";

// 점 색만으로 알리지 않게, 사람이 봐야 하거나 쉬는 카드에는 글자 표시를 붙인다
const FLAG_TEXT: Partial<Record<Progress, string>> = {
  [Progress.NEEDS_PERSON]: "사람 확인",
  [Progress.LIMITED]: "한도로 쉼",
};

export function IssueCard({ card }: { card: IssueCardData }): JSX.Element {
  const flag: string | undefined = FLAG_TEXT[card.state.progress];
  return (
    <Link className={styles.card} to={issuePath(card.issue.number, "overview")} data-progress={card.state.progress}>
      <span className={styles.number}>
        #{card.issue.number}
        {flag === undefined ? null : <span className={styles.flag}>{flag}</span>}
      </span>
      <span className={styles.title}>{card.issue.title}</span>
      {/* 닫힌 이슈의 '닫혔어요' 는 닫힘 배지·칸 이름과 같은 말이라 뺀다 */}
      {card.state.stage === Stage.CLOSED ? null : <span className={styles.sentence}>{stageSentence(card.state)}</span>}
    </Link>
  );
}
