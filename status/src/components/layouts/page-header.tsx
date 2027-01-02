import type { ReactNode, JSX } from "react";

import styles from "./page-header.module.css";

interface PageHeaderProps {
  title: string;
  description?: string;
  children?: ReactNode;
}

export function PageHeader({ title, description, children }: PageHeaderProps): JSX.Element {
  return (
    <header className={styles.header}>
      <h2>{title}</h2>
      {description !== undefined ? <p className={styles.description}>{description}</p> : <></>}
      {children !== undefined ? <div className={styles.actions}>{children}</div> : <></>}
    </header>
  );
}
