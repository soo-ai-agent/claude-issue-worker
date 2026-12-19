import type { JSX, ReactNode } from "react";

import styles from "@styles/features/dashboard/components/detail-section.module.css";

interface DetailSectionProps {
  // 구역 제목. 이슈 화면의 구역 제목은 모두 h3 이다
  readonly title: string;
  // 이 구역에서 무엇을 보는지 해요체 한 문장
  readonly description?: string;
  readonly children: ReactNode;
}

/** 이슈 화면의 탭이 모두 같은 꼴로 쓰는 구역입니다. 제목, 한 줄 설명, 내용 순서예요. */
export function DetailSection({ title, description, children }: DetailSectionProps): JSX.Element {
  return (
    <section className={styles.section}>
      <header className={styles.header}>
        <h3>{title}</h3>
        {description === undefined ? null : <p className={styles.description}>{description}</p>}
      </header>
      {children}
    </section>
  );
}
