import { MessageTime } from "@/features/dashboard/components/new-issue/message-time";
import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

export function UserMessage({ text, at }: { text: string; at: string | null }) {
  return (
    <li className={styles.message} data-from="user">
      <span className={styles.meta}>
        나
        {at === null ? null : (
          <>
            {" "}
            · <MessageTime at={at} />
          </>
        )}
      </span>
      <div className={styles.bubble}>{text}</div>
    </li>
  );
}
