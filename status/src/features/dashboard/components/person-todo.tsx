import type { JSX, ReactNode } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import { StatusBadge } from "@/components/ui/status-badge";
import { CopyCommand } from "@/features/dashboard/components/copy-command";
import { PersonAnswerItem } from "@/features/dashboard/components/person-answer-item";
import { PersonWhyView } from "@/features/dashboard/components/person-why-view";
import type { PersonLink } from "@/features/dashboard/types/person-link";
import type { PersonGuide } from "@/features/dashboard/utils/person";
import { PERSON_KIND_BADGE } from "@/features/dashboard/utils/person-kind";
import { personLinksOf } from "@/features/dashboard/utils/person-links";
import type { PersonWhy } from "@/features/dashboard/utils/person-why";
import type { Comment } from "@/types/github/comment";
import styles from "./person-todo.module.css";

export interface PersonTodoProps {
  readonly guide: PersonGuide;
  readonly issueNumber: number;
  // 열린 PR 이 있는지. 없으면 테스트와 리뷰를 다시 돌리는 답을 뺀다
  readonly hasPullRequest: boolean;
  // 코멘트에서 뽑은 대상과 까닭. 뽑지 못했으면 null
  readonly reason: PersonWhy | null;
  // 엔진이 남긴 멈춘 이유 원문. 까닭을 뽑지 못했을 때 이슈 화면이 보여 준다. 목록 화면은 넘기지 않는다
  readonly why?: Comment | null;
  // 이슈 화면이 그 자리에서 테스트와 리뷰를 다시 돌리는 버튼. 목록 화면은 넘기지 않고, 그 답은 이슈 화면으로 가는 링크가 된다
  readonly renderRerun?: (label: string, isRecommended: boolean) => ReactNode;
  // 배지 옆에 둘 것. 목록 화면은 어느 이슈인지 적는다
  readonly children?: ReactNode;
}

/**
 * 사람에게 하는 부탁 한 건입니다. 부탁 한 문장 → 대상 → 고를 수 있는 답 → 왜 멈췄나요 순서로 보여 줘요.
 * 문장과 답은 utils/person.ts 의 표에서 와요. 이 일을 보여 주는 화면은 모두 이 컴포넌트를 써요.
 */
export function PersonTodo({ guide, issueNumber, hasPullRequest, reason, why, renderRerun, children }: PersonTodoProps): JSX.Element {
  const links: PersonLink[] = personLinksOf(guide.answers, issueNumber, hasPullRequest);
  return (
    <div className={styles.todo}>
      <div className={styles.head}>
        <StatusBadge {...PERSON_KIND_BADGE[guide.kind]} />
        {children}
      </div>
      <p className={styles.ask}>
        {guide.ask.before}
        {guide.ask.target === null ? null : <span className="data">{guide.ask.target}</span>}
        {guide.ask.after}
      </p>
      {reason === null || reason.commands.length === 0 ? null : (
        <div className={styles.target}>
          {reason.commands.map((command: string): JSX.Element => <CopyCommand key={command} command={command} />)}
          <p className={styles.hint}>이 PR의 코드를 내려받은 폴더에서 터미널에 붙여 넣으세요. 오류 없이 끝나면 된 거예요.</p>
        </div>
      )}
      {reason === null || reason.items.length === 0 ? null : (
        <div className={styles.target}>
          <p className={styles.hint}>{reason.itemsTitle}</p>
          <ul className={styles.items}>
            {reason.items.map((item: string): JSX.Element => <li key={item}><MarkdownView text={item} inline /></li>)}
          </ul>
          {reason.more === 0 ? null : <p className={styles.hint}>그 밖에 <span className="data">{reason.more}</span>개</p>}
        </div>
      )}
      {links.length === 0 ? null : (
        <ul className={styles.answers} aria-label="고를 수 있는 답">
          {links.map((link: PersonLink, index: number): JSX.Element => (
            <li key={link.when} className={styles.answer}>
              <p className={styles.when}>{link.when}</p>
              {link.isRerun && renderRerun !== undefined ? renderRerun(link.label, index === 0) : <PersonAnswerItem link={link} isRecommended={index === 0} />}
            </li>
          ))}
        </ul>
      )}
      <PersonWhyView guide={guide} reason={reason} why={why} issueNumber={issueNumber} />
    </div>
  );
}
