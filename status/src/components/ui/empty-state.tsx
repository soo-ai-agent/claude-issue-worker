import type { ReactNode, JSX } from "react";

import styles from "./empty-state.module.css";

interface EmptyStateProps {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
}

export function EmptyState({ title, description, action, compact }: EmptyStateProps): JSX.Element {
  return (
    <div className={styles.empty} data-compact={compact ? "" : undefined}>
      <p className={styles.title}>{title}</p>
      {description !== undefined ? <p className={styles.description}>{description}</p> : <></>}
      {action !== undefined ? <div className={styles.action}>{action}</div> : <></>}
    </div>
  );
}
