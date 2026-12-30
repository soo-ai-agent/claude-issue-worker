import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { MarkdownView } from "@/components/ui/markdown";
import { Section } from "@/components/ui/section";
import styles from "@/features/dashboard/components/issue/issue-body.module.css";
import { readChecklist } from "@/features/dashboard/utils/checklist";
import { issueDetailOptions } from "@/lib/github/issue";
import type { Comment } from "@/types/github";
import { isPersonComment } from "@/utils/comment-kind";

export function IssueBodyRoute() {
  const issueNumber = Number(useParams().issueNumber);
  const { data: detail } = useQuery(issueDetailOptions(issueNumber));
  if (detail === undefined) {
    return null;
  }
  const isClosed = detail.issue.state === "closed";
  const body = (detail.issue.body ?? "").trim();
  const hasChecklistInBody = readChecklist(body).length > 0;
  return (
    <>
      <Section card={false} divided title="이슈 본문">
        {body === "" ? (
          <EmptyState
            compact
            title="본문이 없어요."
            description={isClosed ? undefined : "목표와 완료 기준을 적어 주세요."}
          />
        ) : (
          <div className={styles.body}>
            <MarkdownView text={body} />
          </div>
        )}
      </Section>
      {!hasChecklistInBody && <ChecklistSection comments={detail.comments} isClosed={isClosed} />}
    </>
  );
}

function ChecklistSection({ comments, isClosed }: { comments: Comment[]; isClosed: boolean }) {
  const items = findChecklistInComments(comments);
  if (items.length === 0) {
    return (
      <Section card={false} divided title="완료 기준">
        <EmptyState
          compact
          title={isClosed ? "완료 기준 없이 닫힌 이슈예요." : "완료 기준이 없어요."}
          description={
            isClosed ? undefined : "본문에 '## 완료 기준' 절을 두고 '- ' 목록으로 적어 주세요."
          }
        />
      </Section>
    );
  }
  return (
    <Section
      card={false}
      divided
      title="완료 기준"
      description="본문에 없어 코멘트로 단 기준을 써요."
    >
      <ul className={styles.checklist}>
        {items.map((item) => (
          <li key={item}>
            <MarkdownView text={item} inline />
          </li>
        ))}
      </ul>
    </Section>
  );
}

function findChecklistInComments(comments: Comment[]): string[] {
  const newestFirst = comments.filter(isPersonComment).toReversed();
  for (const comment of newestFirst) {
    const items = readChecklist(comment.body);
    if (items.length > 0) {
      return items;
    }
  }
  return [];
}
