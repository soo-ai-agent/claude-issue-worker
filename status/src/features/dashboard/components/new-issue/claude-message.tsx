import type { JSX, ReactNode } from "react";

import { MessageTime } from "@/features/dashboard/components/new-issue/message-time";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

export interface ClaudeMessageProps {
  // 답한 때. 아직 모르면 null
  readonly at: string | null;
  // 답하지 못하고 끝났으면 danger
  readonly tone?: "danger";
  readonly children: ReactNode;
}

/** Claude 의 말이나 지금 상태입니다. */
export function ClaudeMessage({ at, tone, children }: ClaudeMessageProps): JSX.Element {
  return (
    <li className={styles.message} data-from="claude" data-tone={tone}>
      <span className={styles.meta}>Claude{at === null ? null : <> · <MessageTime at={at} /></>}</span>
      <div className={styles.bubble}>{children}</div>
    </li>
  );
}
