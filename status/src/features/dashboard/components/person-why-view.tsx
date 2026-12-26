import type { JSX } from "react";
import { Link } from "react-router-dom";

import { MarkdownView } from "@/components/ui/markdown";
import { issuePath } from "@/config/paths";
import { CommentCard } from "@/features/dashboard/components/comment-card";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import type { PersonGuide } from "@/features/dashboard/utils/person";
import type { PersonWhy } from "@/features/dashboard/utils/person-why";
import type { Comment } from "@/types/github/comment";
import styles from "@/features/dashboard/components/person-todo.module.css";

export interface PersonWhyViewProps {
  readonly guide: PersonGuide;
  readonly reason: PersonWhy | null;
  readonly why: Comment | null | undefined;
  readonly issueNumber: number;
}

/** 「왜 멈췄나요」입니다. 정한 한 문장에 코멘트에서 뽑은 까닭을 잇고, 뽑지 못했으면 코멘트 원문이나 볼 곳을 알려 줘요. */
export function PersonWhyView({ guide, reason, why, issueNumber }: PersonWhyViewProps): JSX.Element {
  // 까닭을 가리지 못한 채 멈춘 이슈. 목록에서는 이슈 화면으로, 이슈 화면에서는 역할마다 한 일을 적은 탭으로 보낸다
  const isUnknown: boolean = reason === null && why == null && (guide.cause === PersonCause.HALTED || guide.cause === PersonCause.NOT_STARTED);
  return (
    <div className={styles.why}>
      <p className={styles.whyTitle}>왜 멈췄나요</p>
      <p className={styles.whyText}>{guide.what}</p>
      {reason === null || reason.text === null ? null : <p className={styles.whyReason}><MarkdownView text={reason.text} inline /></p>}
      <p className={styles.whyMore}>
        {reason === null ? null : <>{reason.tab === null ? <a href={reason.url}>전체 보기</a> : <Link to={issuePath(issueNumber, reason.tab)}>전체 보기</Link>}</>}
        {isUnknown ? <><Link to={issuePath(issueNumber, why === undefined ? "overview" : "relay")}>{why === undefined ? "이유 보기" : "역할별 기록 보기"}</Link></> : null}
      </p>
      {reason === null && why != null ? <CommentCard comment={why} /> : null}
    </div>
  );
}
