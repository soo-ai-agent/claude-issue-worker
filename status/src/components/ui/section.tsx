import type { JSX, ReactNode } from "react";

import styles from "@styles/components/ui/section.module.css";

interface SectionProps {
  // 구획 제목(h3). 화면 제목(h2) 바로 아래 단계예요
  readonly title: string;
  // 이 구획이 무엇을 보여 주는지 한 문장
  readonly description?: string;
  // 제목 오른쪽에 둘 동작. 주 버튼을 마지막에 둔다
  readonly actions?: ReactNode;
  // 흰 카드로 감쌀지. 목록이나 표처럼 스스로 테두리를 가진 내용이면 끈다
  readonly card?: boolean;
  readonly children: ReactNode;
}

/** 화면 안의 한 구획입니다. 제목(h3), 설명, 오른쪽 동작, 내용 순서로 늘 같은 꼴을 씁니다. */
export function Section({ title, description, actions, card = true, children }: SectionProps): JSX.Element {
  return (
    <section className={styles.section} data-card={card ? "" : undefined}>
      <header className={styles.header}>
        <div className={styles.heading}>
          <h3 className={styles.title}>{title}</h3>
          {description === undefined ? null : <p className={styles.description}>{description}</p>}
        </div>
        {actions === undefined ? null : <div className={styles.actions}>{actions}</div>}
      </header>
      {children}
    </section>
  );
}
