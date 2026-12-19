import type { JSX } from "react";

import type { StatusTone } from "@/types/status-tone";
import styles from "@styles/components/ui/status-badge.module.css";

/** 상태를 색 점과 짧은 글로 보여 줍니다. 색은 `StatusTone` 에서 고르고, 뜻은 늘 `label` 로 씁니다. */
export function StatusBadge({ tone, label }: { tone: StatusTone; label: string }): JSX.Element {
  return (
    <span className={styles.badge} data-tone={tone}>
      <span className={styles.dot} aria-hidden="true" />
      {label}
    </span>
  );
}
