import styles from "./status-badge.module.css";
import type { StatusTone } from "@/types/shared";

export function StatusBadge({ tone, label }: { tone: StatusTone; label: string }) {
  return (
    <span className={styles.badge} data-tone={tone}>
      <span className={styles.dot} aria-hidden="true" />
      {label}
    </span>
  );
}
