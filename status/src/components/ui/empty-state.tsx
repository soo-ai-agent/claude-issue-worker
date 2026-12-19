import type { JSX, ReactNode } from "react";

import styles from "@styles/components/ui/empty-state.module.css";

interface EmptyStateProps {
  // 무엇이 없는지 한 문장. 예: "아직 리뷰 결과가 없어요."
  readonly title: string;
  // 왜 없는지, 언제 생기는지, 지금 할 수 있는 일을 한두 문장으로 알린다
  readonly description?: string;
  // 다음 할 일로 가는 링크나 버튼. 없으면 글만 보인다
  readonly action?: ReactNode;
  // 표나 카드 안처럼 좁은 곳에서는 테두리와 여백을 줄인다
  readonly compact?: boolean;
}

/** 보여 줄 것이 없을 때 쓰는 자리입니다. 무엇이 없는지와 다음에 할 일을 함께 알립니다. */
export function EmptyState({ title, description, action, compact }: EmptyStateProps): JSX.Element {
  return (
    <div className={styles.empty} data-compact={compact ? "" : undefined}>
      <p className={styles.title}>{title}</p>
      {description === undefined ? null : <p className={styles.description}>{description}</p>}
      {action === undefined ? null : <div className={styles.action}>{action}</div>}
    </div>
  );
}
