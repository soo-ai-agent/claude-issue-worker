import type { JSX, ReactNode } from "react";

import styles from "@styles/components/layouts/page-header.module.css";

interface PageHeaderProps {
  readonly title: string;
  // 제목만으로 무슨 화면인지 알면 넘기지 않는다. 넘기면 짧은 한 줄로
  readonly description?: string;
  // 그 화면의 동작 버튼. 주 버튼을 마지막(가장 오른쪽)에 둔다. 없으면 비워 두거나 null 을 넘긴다
  readonly children?: ReactNode;
}

/**
 * 모든 화면이 같은 머리말로 시작합니다. 제목, 필요할 때만 해요체 설명 한 줄, 그 아래 오른쪽 끝의 동작 줄이에요.
 */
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
