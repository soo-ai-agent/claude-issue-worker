import type { ReactNode } from "react";

import { MessageTime } from "@/features/dashboard/components/new-issue/message-time";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

export interface ClaudeMessageProps {
  at: string | null;
  tone?: "danger";
  children: ReactNode;
}

export function ClaudeMessage({ at, tone, children }: ClaudeMessageProps) {
  return (
    <li className={styles.message} data-from="claude" data-tone={tone}>
      <span className={styles.meta}>
        Claude
        {at === null ? null : (
          <>
            {" "}
            · <MessageTime at={at} />
          </>
        )}
      </span>
      <div className={styles.bubble}>{children}</div>
    </li>
  );
}
