import type { JSX } from "react";

import { MessageTime } from "@/features/dashboard/components/new-issue/message-time";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

/** 사람이 보낸 말입니다. at 은 보낸 때이고, 아직 모르면 null 이에요. */
export function UserMessage({ text, at }: { readonly text: string; readonly at: string | null }): JSX.Element {
  return (
    <li className={styles.message} data-from="user">
      <span className={styles.meta}>나{at === null ? null : <> · <MessageTime at={at} /></>}</span>
      <div className={styles.bubble}>{text}</div>
    </li>
  );
}
