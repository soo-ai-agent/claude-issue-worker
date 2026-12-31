import type { JSX } from "react";
import { useOutletContext } from "react-router";

import { EmptyState } from "@/components/ui/empty-state";
import { MarkdownView } from "@/components/ui/markdown";
import { Section } from "@/components/ui/section";
import styles from "@/features/dashboard/components/issue/issue-body.module.css";
import { readChecklist } from "@/features/dashboard/utils/checklist";
import type { Comment } from "@/types/github/comment";
import type { IssueDetail } from "@/types/issue-detail";
import { isPersonComment } from "@/utils/comment-kind";

export function IssueBodyRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const isClosed: boolean = detail.issue.state === "closed";
  const body: string = (detail.issue.body ?? "").trim();
  const hasChecklistInBody: boolean = readChecklist(body).length > 0;
  return (
    <>
      <Section card={false} divided title="이슈 본문">
        {body === "" ? (
          <EmptyState compact title="본문이 없어요." description={isClosed ? undefined : "목표와 완료 기준을 적어 주세요."} />
        ) : (
          <div className={styles.body}>
            <MarkdownView text={body} />
          </div>
        )}
      </Section>
      {!hasChecklistInBody ? <ChecklistSection comments={detail.comments} isClosed={isClosed} /> : <></>}
    </>
  );
}

function ChecklistSection({ comments, isClosed }: { comments: Comment[]; isClosed: boolean }): JSX.Element {
  const items: string[] = findChecklistInComments(comments);
  if (items.length === 0) {
    return (
      <Section card={false} divided title="완료 기준">
        <EmptyState
          compact
          title={isClosed ? "완료 기준 없이 닫힌 이슈예요." : "완료 기준이 없어요."}
          description={isClosed ? undefined : "본문에 '## 완료 기준' 절을 두고 '- ' 목록으로 적어 주세요."}
        />
      </Section>
    );
  }
  return (
    <Section card={false} divided title="완료 기준" description="본문에 없어 코멘트로 단 기준을 써요.">
      <ul className={styles.checklist}>
        {items.map(
          (item: string): JSX.Element => (
            <li key={item}>
              <MarkdownView text={item} inline />
            </li>
          ),
        )}
      </ul>
    </Section>
  );
}

function findChecklistInComments(comments: readonly Comment[]): string[] {
  const newestFirst: Comment[] = comments.filter(isPersonComment).toReversed();
  for (const comment of newestFirst) {
    const items: string[] = readChecklist(comment.body);
    if (items.length > 0) {
      return items;
    }
  }
  return [];
}
