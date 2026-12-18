import type { JSX } from "react";

import type { StatusTone } from "@/types/status-tone";
import styles from "@styles/components/ui/status-badge.module.css";

export function StatusBadge({ tone, label }: { tone: StatusTone; label: string }): JSX.Element {
  return (
    <span className={styles.badge} data-tone={tone}>
      <span className={styles.dot} aria-hidden="true" />
      {label}
    </span>
  );
}
