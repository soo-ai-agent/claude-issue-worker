import type { ReactNode } from "react";

import styles from "./page-header.module.css";

interface PageHeaderProps {
  title: string;
  description?: string;
  children?: ReactNode;
}

export function PageHeader({ title, description, children }: PageHeaderProps) {
  const hasActions = children !== null && children !== undefined && children !== false;
  return (
    <header className={styles.header}>
      <h2>{title}</h2>
      {description === undefined || description === "" ? null : (
        <p className={styles.description}>{description}</p>
      )}
      {hasActions ? <div className={styles.actions}>{children}</div> : null}
    </header>
  );
}
