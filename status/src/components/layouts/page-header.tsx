import type { JSX, ReactNode } from "react";

import styles from "./page-header.module.css";

interface PageHeaderProps {
  readonly title: string;
  readonly description?: string;
  readonly children?: ReactNode;
}

export function PageHeader({ title, description, children }: PageHeaderProps): JSX.Element {
  const hasActions: boolean = children !== null && children !== undefined && children !== false;
  return (
    <header className={styles.header}>
      <h2>{title}</h2>
      {description === undefined || description === "" ? null : <p className={styles.description}>{description}</p>}
      {hasActions ? <div className={styles.actions}>{children}</div> : null}
    </header>
  );
}
