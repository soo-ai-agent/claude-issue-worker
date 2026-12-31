import type { JSX } from "react";
import styles from "./status-badge.module.css";
import type { StatusTone } from "@/types/status-tone";

export function StatusBadge({ tone, label }: { tone: StatusTone; label: string }): JSX.Element {
  return (
    <span className={styles.badge} data-tone={tone}>
      <span className={styles.dot} aria-hidden="true" />
      {label}
    </span>
  );
}
