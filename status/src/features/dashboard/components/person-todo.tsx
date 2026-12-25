import type { JSX, ReactNode } from "react";
import { Link } from "react-router-dom";

import { MarkdownView } from "@/components/ui/markdown";
import { StatusBadge } from "@/components/ui/status-badge";
import { issuePath } from "@/config/dashboard";
import { CommentCard } from "@/features/dashboard/components/comment-list";
import { PersonCause } from "@/features/dashboard/types/stage";
import { PERSON_ACTION_TEXT, PersonAction, type PersonGuide, pathOfPersonAction } from "@/features/dashboard/utils/person";
import type { PersonWhy } from "@/features/dashboard/utils/person-why";
import type { Comment, Issue } from "@/types/github";
import { StatusTone } from "@/types/status-tone";
import styles from "@styles/features/dashboard/components/person-todo.module.css";

/** 「코멘트 남기기」로 왔다는 표시. 코멘트 칸(CommentForm)이 이 값을 보고 그 칸으로 내려가요. */
export interface ToCommentState {
  readonly toComment: true;
}
const TO_COMMENT: ToCommentState = { toComment: true };

/** 목록에서 쓰는 머리: 할 일의 종류(확인, 병합)와 이슈. 색만으로 가리지 않게 글자를 함께 둔다 */
export function PersonIssueHead({ issue, guide }: { issue: Issue; guide: PersonGuide }): JSX.Element {
  const isMerge: boolean = guide.cause === PersonCause.MERGE;
  return (
    <>
      <StatusBadge tone={isMerge ? StatusTone.WAITING : StatusTone.FAILED} label={isMerge ? "병합" : "확인"} />
      <Link to={issuePath(issue.number, "overview")}>#{issue.number} <span className="data">{issue.title}</span></Link>
    </>
  );
}

/** 「왜」 칸의 구체적인 까닭입니다. 까닭 한두 문장, 근거 몇 줄, 원문으로 가는 「전체 보기」 순서예요. 값은 GitHub 에서 와서 데이터 색이에요. */
function PersonWhyView({ reason, issueNumber }: { reason: PersonWhy; issueNumber: number }): JSX.Element {
  return (
    <div className={styles.why}>
      {reason.text === null ? null : <p className={`data ${styles.whyText}`}><MarkdownView text={reason.text} inline /></p>}
      {reason.items.length === 0 ? null : (
        <>
          <p className={styles.whyTitle}>{reason.itemsTitle}</p>
          <ul className={`data ${styles.whyItems}`}>
            {reason.items.map((item: string) => <li key={item}><MarkdownView text={item} inline /></li>)}
          </ul>
        </>
      )}
      <p className={styles.whyMore}>
        {reason.more === 0 ? null : <>그 밖에 <span className="data">{reason.more}</span>개 · </>}
        {reason.tab === null ? <a href={reason.url}>전체 보기</a> : <Link to={issuePath(issueNumber, reason.tab)}>전체 보기</Link>}
      </p>
    </div>
  );
}

interface PersonTodoProps {
  readonly guide: PersonGuide;
  readonly issueNumber: number;
  readonly head: ReactNode;
  // 코멘트에서 뽑은 구체적인 까닭. 뽑지 못했으면 null
  readonly reason: PersonWhy | null;
  // 엔진이 남긴 멈춘 이유 원문. 까닭을 뽑지 못했을 때 이슈 화면이 보여 준다. 목록 화면은 넘기지 않고, 「이유 보기」 버튼이 이슈 화면으로 보낸다
  readonly why?: Comment | null;
  // 가는 곳 없이 그 자리에서 하는 동작(테스트와 리뷰 다시 돌리기)
  readonly children?: ReactNode;
}

/**
 * 사람이 확인해야 하는 일 한 건입니다. 무슨 일 / 왜 / 할 일을 늘 이 순서와 이 모양으로 보여 주고, 할 일을 하는 버튼을 바로 아래에 둬요.
 * 문장과 버튼은 utils/person.ts 의 표에서 와요. 이 일을 보여 주는 화면은 모두 이 컴포넌트를 써요.
 */
export function PersonTodo({ guide, issueNumber, head, reason, why, children }: PersonTodoProps): JSX.Element {
  const isDetail: boolean = why !== undefined;
  const links: JSX.Element[] = [];
  for (const action of guide.actions) {
    const path: string | null = pathOfPersonAction(action, issueNumber);
    if (path === null) {
      continue;
    }
    const variant: string | undefined = links.length === 0 ? "primary" : undefined;
    if (action !== PersonAction.REASON || !isDetail) {
      links.push(
        <Link key={action} className="button" data-variant={variant} to={path} state={action === PersonAction.COMMENT ? TO_COMMENT : undefined}>
          {PERSON_ACTION_TEXT[action]}
        </Link>,
      );
    } else if (why === null) {
      // 이슈 화면인데 엔진이 이유를 남기지 않았다. 역할마다 마지막에 한 일을 보여 주는 탭으로 보낸다
      links.push(<Link key={action} className="button" data-variant={variant} to={issuePath(issueNumber, "relay")}>역할별 기록 보기</Link>);
    }
  }
  return (
    <div className={styles.todo}>
      <div className={styles.head}>{head}</div>
      <div className={styles.row}>
        <span className={styles.label}>무슨 일</span>
        <p className={styles.what}>{guide.what}</p>
      </div>
      {reason === null && why == null ? null : (
        <div className={styles.row}>
          <span className={styles.label}>왜</span>
          {reason !== null ? <PersonWhyView reason={reason} issueNumber={issueNumber} /> : why == null ? null : <CommentCard comment={why} />}
        </div>
      )}
      <div className={styles.row}>
        <span className={styles.label}>할 일</span>
        <ol className={styles.steps}>{guide.steps.map((step: string) => <li key={step}>{step}</li>)}</ol>
      </div>
      {links.length === 0 && children == null ? null : (
        <div className={styles.actions}>
          {links}
          {children}
        </div>
      )}
    </div>
  );
}
