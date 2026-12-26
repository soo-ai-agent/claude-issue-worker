import type { JSX } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { MarkdownView } from "@/components/ui/markdown";
import { Section } from "@/components/ui/section";
import { type IssueBodyView, useIssueBody } from "@/features/dashboard/hooks/use-issue-body";
import { ChecklistSource } from "@/features/dashboard/types/checklist-source";
import styles from "./issue-body.module.css";

/** 사람이 맡긴 이슈 본문과 완료 기준. 개요가 길어지지 않게 따로 둡니다. */
export function IssueBody({ issueNumber }: { readonly issueNumber: number }): JSX.Element {
  const view: IssueBodyView = useIssueBody(issueNumber);
  if (view.status === "pending") {
    return <></>;
  }
  return (
    <>
      <Section card={false} divided title="이슈 본문">
        {view.body === ""
          ? (
            <EmptyState
              compact
              title="본문이 없어요."
              description={view.isClosed ? undefined : "목표와 완료 기준을 적어 주세요."}
            />
          )
          : <div className={styles.body}><MarkdownView text={view.body} /></div>}
      </Section>
      {view.checklist.source === ChecklistSource.BODY
        ? null
        : (
          <Section
            card={false}
            divided
            title="완료 기준"
            description={view.checklist.source === ChecklistSource.COMMENT ? "본문에 없어 코멘트로 단 기준을 써요." : undefined}
          >
            {view.checklist.items.length === 0
              ? (
                <EmptyState
                  compact
                  title={view.isClosed ? "완료 기준 없이 닫힌 이슈예요." : "완료 기준이 없어요."}
                  description={view.isClosed ? undefined : "본문에 '## 완료 기준' 절을 두고 '- ' 목록으로 적어 주세요."}
                />
              )
              : (
                <ul className={styles.checklist}>
                  {view.checklist.items.map((item: string): JSX.Element => <li key={item}><MarkdownView text={item} inline /></li>)}
                </ul>
              )}
          </Section>
        )}
    </>
  );
}
