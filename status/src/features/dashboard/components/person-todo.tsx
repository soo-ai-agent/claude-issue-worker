import type { ReactNode, JSX } from "react";
import { Link } from "react-router";

import { MarkdownView } from "@/components/ui/markdown";
import { getIssuePath } from "@/config/paths";
import { CommentCard } from "@/features/dashboard/components/comment-card";
import styles from "@/features/dashboard/components/person-todo.module.css";
import { PERSON_ACTION_TEXT } from "@/features/dashboard/utils/person";
import { PersonAction, type PersonGuide } from "@/features/dashboard/utils/person-guide-text";
import { makeIssuePersonLinks, makePersonLinks, type PersonLink } from "@/features/dashboard/utils/person-links";
import type { PersonReason } from "@/features/dashboard/utils/person-why";
import { RunChecks } from "@/features/editor/components/run-checks";
import type { Comment } from "@/types/github/comment";
import baseStyles from "@/components/ui/base.module.css";
import { ButtonLink } from "@/components/ui/button-link";

interface PersonTodoProps {
  guide: PersonGuide;
  issueNumber: number;
  head: ReactNode;
  reason: PersonReason | null;
  reasonComment: Comment | null;
  isOnOverview: boolean;
  openPullRequestNumber: number | null;
}

export function PersonTodo({ guide, issueNumber, head, reason, reasonComment, isOnOverview, openPullRequestNumber }: PersonTodoProps): JSX.Element {
  const links: PersonLink[] = isOnOverview ? makeIssuePersonLinks(guide.actions, issueNumber, reasonComment) : makePersonLinks(guide.actions, issueNumber);
  const canRerunChecks: boolean = openPullRequestNumber !== null && guide.actions.includes(PersonAction.RERUN);
  return (
    <div className={styles.todo}>
      {head !== null ? <div className={styles.head}>{head}</div> : <></>}
      <div className={styles.row}>
        <span className={styles.label}>무슨 일</span>
        <p className={styles.what}>{guide.whatHappened}</p>
      </div>
      {reason !== null ? (
        <div className={styles.row}>
          <span className={styles.label}>왜</span>
          <Reason reason={reason} issueNumber={issueNumber} isOnOverview={isOnOverview} />
        </div>
      ) : (
        <></>
      )}
      {reason === null && reasonComment !== null ? (
        <div className={styles.row}>
          <span className={styles.label}>왜</span>
          <CommentCard comment={reasonComment} />
        </div>
      ) : (
        <></>
      )}
      <div className={styles.row}>
        <span className={styles.label}>할 일</span>
        <ol className={styles.steps}>
          {guide.steps.map(
            (step: string): JSX.Element => (
              <li key={step}>{step}</li>
            ),
          )}
        </ol>
      </div>
      {links.length > 0 || canRerunChecks ? (
        <div className={styles.actions}>
          {links.map(
            (link: PersonLink, index: number): JSX.Element => (
              <ButtonLink key={link.label} data-variant={index === 0 ? "primary" : undefined} to={link.path} state={link.state}>
                {link.label}
              </ButtonLink>
            ),
          )}
          {canRerunChecks && openPullRequestNumber !== null ? <RunChecks pr={openPullRequestNumber} label={PERSON_ACTION_TEXT[PersonAction.RERUN]} /> : <></>}
        </div>
      ) : (
        <></>
      )}
    </div>
  );
}

interface ReasonProps {
  reason: PersonReason;
  issueNumber: number;
  isOnOverview: boolean;
}

function Reason({ reason, issueNumber, isOnOverview }: ReasonProps): JSX.Element {
  const hasMore: boolean = reason.moreCount > 0;
  const hasFullLink: boolean = !isOnOverview || reason.tab !== "overview";
  return (
    <div className={styles.why}>
      {reason.text !== null ? (
        // 마크다운이 안에 p 를 그려서 바깥을 p 로 두면 HTML 규칙에 어긋난다
        <div className={styles.whyText}>
          <MarkdownView text={reason.text} inline />
        </div>
      ) : (
        <></>
      )}
      <ReasonItems reason={reason} />
      {hasMore || hasFullLink ? (
        <p className={styles.whyMore}>
          {hasMore ? (
            <>
              그 밖에 <span className={baseStyles.data}>{reason.moreCount}</span>개
            </>
          ) : (
            <></>
          )}
          {hasMore && hasFullLink && " · "}
          {hasFullLink ? <Link to={getIssuePath(issueNumber, reason.tab)}>전체 보기</Link> : <></>}
        </p>
      ) : (
        <></>
      )}
    </div>
  );
}

export function ReasonItems({ reason }: { reason: PersonReason }): JSX.Element {
  if (reason.items.length === 0) {
    return <></>;
  }
  return (
    <>
      <p className={styles.whyTitle}>{reason.itemsTitle}</p>
      <ul className={styles.whyItems}>
        {reason.items.map(
          (item: string): JSX.Element => (
            <li key={item}>
              <MarkdownView text={item} inline />
            </li>
          ),
        )}
      </ul>
    </>
  );
}
