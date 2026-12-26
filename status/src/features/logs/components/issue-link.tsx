import type { JSX } from "react";
import { Link } from "react-router-dom";

import styles from "./issue-link.module.css";

interface IssueLinkProps {
  readonly number: number;
  // 보드에서 읽은 이슈 제목. 모르면 null 이고 번호만 그려요
  readonly title: string | null;
  readonly to: string;
  // 링크 이름을 따로 줄 때(목록의 「… 로그만 보기」)
  readonly label?: string;
  // 참이면 긴 제목을 한 줄로 자르고 title 로 다 보여 줘요(목록). 아니면 줄을 바꿔 다 보여 줘요
  readonly oneLine?: boolean;
}

/** 「이슈 #17 제목」 링크예요. */
export function IssueLink({ number, title, to, label, oneLine }: IssueLinkProps): JSX.Element {
  return (
    <Link className={styles.issue} to={to} aria-label={label} title={oneLine ? title ?? undefined : undefined}>
      <span className={styles.issueNumber}>이슈 <span className="data">#{number}</span></span>
      {/* 전역 클래스 data(데이터 색)와 모듈 클래스를 함께 써요. 한 클래스로 합치면 CSS 순서가 달라져 색이 바뀔 수 있어 그대로 뒀어요 */}
      {title === null ? null : <span className={`data ${oneLine ? styles.oneLine : ""}`}>{title}</span>}
    </Link>
  );
}
