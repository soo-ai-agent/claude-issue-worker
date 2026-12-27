// 이슈의 「본문」 탭. 본문과, 본문에 없을 때는 완료 기준을 따로 보여 준다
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
  // 받는 중과 실패는 탭을 감싼 IssueLayout 이 그린다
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

// 본문에 완료 기준이 없을 때, 사람이 코멘트로 단 기준을 찾아 보여 준다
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

// 완료 기준을 적은 코멘트가 여럿이면 가장 최근 것을 쓴다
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
