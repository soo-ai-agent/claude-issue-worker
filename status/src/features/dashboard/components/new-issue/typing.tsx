import styles from "@/features/dashboard/components/new-issue/issue-draft.module.css";

export function Typing({ text }: { text: string }) {
  return (
    <span className={styles.typing}>
      <span className={styles.dots} aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {text}
    </span>
  );
}
