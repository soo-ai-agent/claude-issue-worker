import type { JSX, ReactNode } from "react";

import styles from "@styles/components/layouts/page-header.module.css";

/**
 * 모든 화면이 같은 머리말로 시작합니다. 제목, 해요체 설명 한두 문장, 그 아래 오른쪽 끝의 동작 줄이에요.
 * children 에는 그 화면의 동작 버튼을 넣고, 주 버튼을 마지막(가장 오른쪽)에 둡니다.
 */
export function PageHeader(
  { title, description, children }: { title: string; description: string; children: ReactNode },
): JSX.Element {
  return (
    <header className={styles.header}>
      <h2>{title}</h2>
      <p className={styles.description}>{description}</p>
      {children === null ? null : <div className={styles.actions}>{children}</div>}
    </header>
  );
}
