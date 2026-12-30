// 사람이 할 일 하나. 무슨 일인지, 왜 그런지, 무엇을 하면 되는지와 바로 가는 버튼을 보여 준다
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { MarkdownView } from "@/components/ui/markdown";
import { getIssuePath } from "@/config/paths";
import { CommentCard } from "@/features/dashboard/components/comment-card";
import styles from "@/features/dashboard/components/person-todo.module.css";
import {
  PERSON_ACTION_TEXT,
  PersonAction,
  type PersonGuide,
} from "@/features/dashboard/utils/person";
import { makePersonLinks } from "@/features/dashboard/utils/person-links";
import type { PersonReason } from "@/features/dashboard/utils/person-why";
import { RunChecks } from "@/features/editor/components/run-checks";
import type { Comment } from "@/types/github";

interface PersonTodoProps {
  guide: PersonGuide;
  issueNumber: number;
  // 배지와 이슈 링크. 화면이 머리를 따로 그리면 null 을 준다
  head: ReactNode;
  reason: PersonReason | null;
  // 이슈 화면은 까닭을 적은 코멘트를 주고(못 찾았으면 null), 목록 화면은 주지 않는다
  reasonComment?: Comment | null;
  // 열린 PR 의 번호. 열린 PR 이 없으면 null 이고, 그때는 다시 돌릴 것이 없다
  openPullRequestNumber: number | null;
}

export function PersonTodo({
  guide,
  issueNumber,
  head,
  reason,
  reasonComment,
  openPullRequestNumber,
}: PersonTodoProps) {
  const links = makePersonLinks(guide.actions, issueNumber, reasonComment);
  // 「다시 돌리기」는 다른 화면으로 보내지 않고 이 자리에서 누른다
  const canRerunChecks =
    openPullRequestNumber !== null && guide.actions.includes(PersonAction.RERUN);
  return (
    <div className={styles.todo}>
      {head !== null && <div className={styles.head}>{head}</div>}
      <div className={styles.row}>
        <span className={styles.label}>무슨 일</span>
        <p className={styles.what}>{guide.whatHappened}</p>
      </div>
      {reason !== null && (
        <div className={styles.row}>
          <span className={styles.label}>왜</span>
          <Reason
            reason={reason}
            issueNumber={issueNumber}
            isOnOverview={reasonComment !== undefined}
          />
        </div>
      )}
      {/* 까닭을 짧게 뽑지 못했으면 코멘트를 그대로 보여 준다 */}
      {reason === null && reasonComment && (
        <div className={styles.row}>
          <span className={styles.label}>왜</span>
          <CommentCard comment={reasonComment} />
        </div>
      )}
      <div className={styles.row}>
        <span className={styles.label}>할 일</span>
        <ol className={styles.steps}>
          {guide.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>
      {(links.length > 0 || canRerunChecks) && (
        <div className={styles.actions}>
          {links.map((link, index) => (
            <Link
              key={link.label}
              className="button"
              data-variant={index === 0 ? "primary" : undefined}
              to={link.path}
              state={link.state}
            >
              {link.label}
            </Link>
          ))}
          {canRerunChecks && (
            <RunChecks pr={openPullRequestNumber} label={PERSON_ACTION_TEXT[PersonAction.RERUN]} />
          )}
        </div>
      )}
    </div>
  );
}

interface ReasonProps {
  reason: PersonReason;
  issueNumber: number;
  // 이슈 화면의 개요 탭에 그리는가. 이슈 화면은 할 일을 개요 탭에서만 펼친다
  isOnOverview: boolean;
}

function Reason({ reason, issueNumber, isOnOverview }: ReasonProps) {
  const hasMore = reason.moreCount > 0;
  // 개요 탭에서 개요 탭으로 가는 「전체 보기」는 눌러도 화면이 그대로라 그리지 않는다
  const hasFullLink = !isOnOverview || reason.tab !== "overview";
  return (
    <div className={styles.why}>
      {reason.text !== null && (
        // 마크다운은 안에 문단(p)을 그리므로 바깥을 p 로 두면 HTML 규칙에 어긋난다
        <div className={styles.whyText}>
          <MarkdownView text={reason.text} inline />
        </div>
      )}
      <ReasonItems reason={reason} />
      {(hasMore || hasFullLink) && (
        <p className={styles.whyMore}>
          {hasMore && (
            <>
              그 밖에 <span className="data">{reason.moreCount}</span>개
            </>
          )}
          {hasMore && hasFullLink && " · "}
          {hasFullLink && <Link to={getIssuePath(issueNumber, reason.tab)}>전체 보기</Link>}
        </p>
      )}
    </div>
  );
}

// 통과하지 못한 것, 남은 고칠 점 같은 이름 목록. 홈은 까닭 가운데 이 목록만 보인다
export function ReasonItems({ reason }: { reason: PersonReason }) {
  if (reason.items.length === 0) {
    return null;
  }
  return (
    <>
      <p className={styles.whyTitle}>{reason.itemsTitle}</p>
      <ul className={styles.whyItems}>
        {reason.items.map((item) => (
          <li key={item}>
            <MarkdownView text={item} inline />
          </li>
        ))}
      </ul>
    </>
  );
}
