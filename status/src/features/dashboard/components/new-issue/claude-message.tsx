import type { JSX, ReactNode } from "react";

import { MessageTime } from "@/features/dashboard/components/new-issue/message-time";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

export interface ClaudeMessageProps {
  readonly at: string | null;
  readonly tone?: "danger";
  readonly children: ReactNode;
}

export function ClaudeMessage({ at, tone, children }: ClaudeMessageProps): JSX.Element {
  return (
    <li className={styles.message} data-from="claude" data-tone={tone}>
      <span className={styles.meta}>Claude{at === null ? null : <> · <MessageTime at={at} /></>}</span>
      <div className={styles.bubble}>{children}</div>
    </li>
  );
}
