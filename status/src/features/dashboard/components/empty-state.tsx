import type { JSX } from "react";

import styles from "@styles/features/dashboard/components/empty-state.module.css";

interface EmptyStateProps {
  // 무엇이 없는지 한 문장
  readonly text: string;
  // 언제 생기는지나 다음에 할 일. 없으면 비운다
  readonly next?: string;
}

/** 보일 것이 없을 때 그 까닭과 다음 걸음을 같은 꼴로 알려 줍니다. */
export function EmptyState({ text, next }: EmptyStateProps): JSX.Element {
  return (
    <div className={styles.empty}>
      <p className={styles.text}>{text}</p>
      {next === undefined ? null : <p className={styles.next}>{next}</p>}
    </div>
  );
}
