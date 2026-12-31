import type { JSX, ReactNode } from "react";

import styles from "./page-container.module.css";

interface PageContainerProps {
  isFullWidth?: boolean;
  children: ReactNode;
}

export function PageContainer({ isFullWidth = false, children }: PageContainerProps): JSX.Element {
  return (
    <div className={styles.page} data-full-width={isFullWidth ? "" : undefined}>
      {children}
    </div>
  );
}
