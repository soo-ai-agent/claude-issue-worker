import { type JSX, type ReactNode, useId } from "react";

import styles from "@styles/components/ui/section.module.css";

interface SectionProps {
  // 구획 제목. 화면 제목(h2) 바로 아래 단계라 h3 이 기본이에요
  readonly title: string;
  // 이 구획이 무엇을 보여 주는지 해요체 한두 문장. 링크를 넣어도 돼요
  readonly description?: ReactNode;
  // 제목 오른쪽에 둘 동작. 주 버튼을 마지막에 둔다
  readonly actions?: ReactNode;
  // 흰 카드로 감쌀지. 목록이나 표처럼 스스로 테두리를 가진 내용이면 끈다
  readonly card?: boolean;
  // 카드가 아닌 구획끼리 위에 가는 줄을 그어 가른다. 이슈 탭처럼 구획이 이어지는 화면에서 쓴다
  readonly divided?: boolean;
  // 구획 안의 구획이면 4 로 낮춘다
  readonly headingLevel?: 3 | 4;
  // 주소의 #이름 으로 바로 오거나 다른 곳에서 가리킬 때 쓰는 id
  readonly id?: string;
  // 바로 위 탭이나 화면 제목과 같은 이름이면 제목을 눈에서만 숨긴다(낭독기는 읽음). 같은 글이 두 번 보이지 않게
  readonly hideTitle?: boolean;
  readonly children: ReactNode;
}

/**
 * 화면 안의 한 구획입니다. 제목, 설명, 오른쪽 동작, 내용 순서로 늘 같은 꼴을 씁니다.
 *
 * - 설정, 개요처럼 따로 읽는 덩어리: `<Section title="…" description="…">` (흰 카드)
 * - 표나 목록을 담을 때: `<Section title="…" card={false}>` (표가 스스로 테두리를 가짐)
 * - 이슈 탭처럼 구획이 위아래로 이어질 때: `<Section title="…" card={false} divided>`
 * - 카드 안의 작은 구획: `<Section title="…" card={false} headingLevel={4}>`
 *
 * 구획 이름은 제목으로 화면 낭독기에 알려요(aria-labelledby).
 */
export function Section({
  title,
  description,
  actions,
  card = true,
  divided = false,
  headingLevel = 3,
  id,
  hideTitle = false,
  children,
}: SectionProps): JSX.Element {
  const titleId: string = useId();
  const Heading: "h3" | "h4" = headingLevel === 4 ? "h4" : "h3";
  return (
    <section
      id={id}
      className={styles.section}
      aria-labelledby={titleId}
      data-card={card ? "" : undefined}
      data-divided={!card && divided ? "" : undefined}
      data-level={headingLevel}
    >
      <header className={styles.header}>
        <div className={styles.heading}>
          <Heading id={titleId} className={hideTitle ? "sr-only" : styles.title}>{title}</Heading>
          {description === undefined ? null : <p className={styles.description}>{description}</p>}
        </div>
        {actions === undefined ? null : <div className={styles.actions}>{actions}</div>}
      </header>
      {children}
    </section>
  );
}
