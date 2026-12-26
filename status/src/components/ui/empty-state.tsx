import type { JSX, ReactNode } from "react";

import styles from "./empty-state.module.css";

interface EmptyStateProps {
  readonly title: string;
  readonly description?: ReactNode;
  readonly action?: ReactNode;
  readonly compact?: boolean;
}

export function EmptyState({ title, description, action, compact }: EmptyStateProps): JSX.Element {
  return (
    <div className={styles.empty} data-compact={compact ? "" : undefined}>
      <p className={styles.title}>{title}</p>
      {description === undefined ? null : <p className={styles.description}>{description}</p>}
      {action === undefined ? null : <div className={styles.action}>{action}</div>}
    </div>
  );
}
