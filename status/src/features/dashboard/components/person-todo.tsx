import type { ReactNode, JSX } from "react";
import { Link } from "react-router";

import { MarkdownView } from "@/components/ui/markdown";
import { CommentCard } from "@/features/dashboard/components/comment-card";
import styles from "@/features/dashboard/components/person-todo.module.css";
import { PERSON_ACTION_TEXT, WhyKind, type PersonWhy } from "@/features/dashboard/utils/person";
import { PersonAction, type PersonGuide } from "@/features/dashboard/utils/person-guide-text";
import { makeIssuePersonLinks, makePersonLinks, type PersonLink } from "@/features/dashboard/utils/person-links";
import { type PersonReason } from "@/features/dashboard/utils/person-why";
import { RunChecks } from "@/features/editor/components/run-checks";

interface PersonTodoProps {
  guide: PersonGuide;
  issueNumber: number;
  head: ReactNode;
  why: PersonWhy;
  isOnOverview: boolean;
  openPullRequestNumber: number;
}

export function PersonTodo({ guide, issueNumber, head, why, isOnOverview, openPullRequestNumber }: PersonTodoProps): JSX.Element {
  const links: PersonLink[] = isOnOverview ? makeIssuePersonLinks(guide.actions, issueNumber, why) : makePersonLinks(guide.actions, issueNumber);
  const canRerunChecks: boolean = openPullRequestNumber !== 0 && guide.actions.includes(PersonAction.RERUN);
  return (
    <div className={styles.todo}>
      {head !== null ? <div className={styles.head}>{head}</div> : <></>}
      <div className={styles.row}>
        <span className={styles.label}>무슨 일</span>
        <p className={styles.what}>{guide.whatHappened}</p>
      </div>
      {why.kind === WhyKind.REASON ? (
        <div className={styles.row}>
          <span className={styles.label}>왜</span>
          <Reason reason={why.reason} issueNumber={issueNumber} isOnOverview={isOnOverview} />
        </div>
      ) : (
        <></>
      )}
      {why.kind === WhyKind.COMMENT && isOnOverview ? (
        <div className={styles.row}>
          <span className={styles.label}>왜</span>
          <CommentCard comment={why.comment} />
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
              <Link key={link.label} className="button" data-variant={index === 0 ? "primary" : undefined} to={link.path} state={{ isCommentLink: link.isCommentLink }}>
                {link.label}
              </Link>
            ),
          )}
          {canRerunChecks ? <RunChecks pr={openPullRequestNumber} label={PERSON_ACTION_TEXT[PersonAction.RERUN]} /> : <></>}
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
      {reason.text !== "" ? (
        // MDEditor 는 안에 p 를 그리고, HTML 은 p 안의 p 를 받지 않는다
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
              그 밖에 <span className="data">{reason.moreCount}</span>개
            </>
          ) : (
            <></>
          )}
          {hasMore && hasFullLink && " · "}
          {hasFullLink ? <Link to={`/issues/${issueNumber}/${reason.tab}`}>전체 보기</Link> : <></>}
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
