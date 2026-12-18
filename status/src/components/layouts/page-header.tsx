import type { JSX, ReactNode } from "react";

import styles from "@styles/components/layouts/page-header.module.css";

/** 페이지 맨 위의 제목 줄입니다. children 에는 그 페이지의 주 동작을 넣습니다. */
export function PageHeader({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <header className={styles.header}>
      <h2>{title}</h2>
      <div className={styles.actions}>{children}</div>
    </header>
  );
}
