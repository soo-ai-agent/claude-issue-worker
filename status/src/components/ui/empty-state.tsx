import type { JSX, ReactNode } from "react";

import styles from "@styles/components/ui/empty-state.module.css";

interface EmptyStateProps {
  // 무엇이 없는지 한 문장. 예: "아직 리뷰 결과가 없어요."
  readonly title: string;
  // 왜 없는지, 언제 생기는지, 지금 할 수 있는 일을 한두 문장으로 알린다. 링크를 넣어도 된다
  readonly description?: ReactNode;
  // 다음 할 일로 가는 링크나 버튼. 없으면 글만 보인다
  readonly action?: ReactNode;
  // 표 칸, 카드 안, 옆 칸처럼 좁은 곳에서는 왼쪽 맞춤에 여백을 줄인다
  readonly compact?: boolean;
}

/**
 * 보여 줄 것이 없을 때 쓰는 자리입니다. 무엇이 없는지와 다음에 할 일을 함께 알립니다.
 *
 * - 화면이나 구획이 통째로 비었을 때: `<EmptyState title="아직 PR 이 없어요." description="일꾼이 첫 커밋을 올리면 열려요." />`
 * - 카드나 탭 안의 작은 빈 자리: `<EmptyState compact title="…" description="…" />`
 * - 바로 할 일이 있을 때: `action={<Link className="button" data-variant="primary" to={…}>이슈 만들기</Link>}`
 *
 * 표가 비었을 때는 표 아래에 data-table.module.css 의 `.empty` 칸을 써요. 생김새가 같아요.
 */
export function EmptyState({ title, description, action, compact }: EmptyStateProps): JSX.Element {
  return (
    <div className={styles.empty} data-compact={compact ? "" : undefined}>
      <p className={styles.title}>{title}</p>
      {description === undefined ? null : <p className={styles.description}>{description}</p>}
      {action === undefined ? null : <div className={styles.action}>{action}</div>}
    </div>
  );
}
