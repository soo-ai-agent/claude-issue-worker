import { EmptyState } from "@/components/ui/empty-state";
import { MarkdownView } from "@/components/ui/markdown";
import { Section } from "@/components/ui/section";
import { useIssueBody } from "@/features/dashboard/hooks/use-issue-body";
import { ChecklistSource } from "@/features/dashboard/types/checklist-source";
import styles from "./issue-body.module.css";

export function IssueBody({ issueNumber }: { issueNumber: number }) {
  const view = useIssueBody(issueNumber);
  if (view.status === "pending") {
    return null;
  }
  return (
    <>
      <Section card={false} divided title="이슈 본문">
        {view.body === "" ? (
          <EmptyState
            compact
            title="본문이 없어요."
            description={view.isClosed ? undefined : "목표와 완료 기준을 적어 주세요."}
          />
        ) : (
          <div className={styles.body}>
            <MarkdownView text={view.body} />
          </div>
        )}
      </Section>
      {view.checklist.source === ChecklistSource.BODY ? null : (
        <Section
          card={false}
          divided
          title="완료 기준"
          description={
            view.checklist.source === ChecklistSource.COMMENT
              ? "본문에 없어 코멘트로 단 기준을 써요."
              : undefined
          }
        >
          {view.checklist.items.length === 0 ? (
            <EmptyState
              compact
              title={view.isClosed ? "완료 기준 없이 닫힌 이슈예요." : "완료 기준이 없어요."}
              description={
                view.isClosed
                  ? undefined
                  : "본문에 '## 완료 기준' 절을 두고 '- ' 목록으로 적어 주세요."
              }
            />
          ) : (
            <ul className={styles.checklist}>
              {view.checklist.items.map((item) => (
                <li key={item}>
                  <MarkdownView text={item} inline />
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}
    </>
  );
}
