import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { MarkdownView } from "@/components/ui/markdown";
import { Section } from "@/components/ui/section";
import { doneChecklist } from "@/features/dashboard/utils/checklist";
import { isPersonComment } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/dashboard";
import styles from "@styles/app/routes/issues/issue/body.module.css";

/** 완료 기준을 어디서 읽었는지입니다. 본문에 있으면 본문이 이미 보여 주므로 따로 그리지 않아요. */
enum ChecklistSource {
  BODY = "body",
  COMMENT = "comment",
  NONE = "none",
}

interface Checklist {
  readonly source: ChecklistSource;
  readonly items: readonly string[];
}

/** 엔진처럼 본문을 먼저 보고, 없으면 사람이 코멘트로 단 완료 기준을 최신 것부터 봅니다. */
function checklistOfIssue(detail: IssueDetail): Checklist {
  const fromBody: string[] = doneChecklist(detail.issue.body ?? "");
  if (fromBody.length > 0) {
    return { source: ChecklistSource.BODY, items: fromBody };
  }
  for (const comment of detail.comments.toReversed()) {
    const fromComment: string[] = isPersonComment(comment) ? doneChecklist(comment.body) : [];
    if (fromComment.length > 0) {
      return { source: ChecklistSource.COMMENT, items: fromComment };
    }
  }
  return { source: ChecklistSource.NONE, items: [] };
}

/** 사람이 맡긴 이슈 본문과 완료 기준. 개요가 길어지지 않게 따로 둡니다. */
export function IssueBodyRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const checklist: Checklist = checklistOfIssue(detail);
  const isClosed: boolean = detail.issue.state === "closed";
  const body: string = (detail.issue.body ?? "").trim();
  return (
    <>
      <Section
        card={false}
        divided
        title="이슈 본문"
        description={checklist.source === ChecklistSource.BODY
          ? "사람이 Claude 에게 맡긴 일이에요. 완료 기준도 본문 안에 있어요. 고치려면 「고치기」 탭을 쓰세요."
          : "사람이 Claude 에게 맡긴 일이에요. 고치려면 「고치기」 탭을 쓰세요."}
      >
        {body === ""
          ? (
            <EmptyState
              compact
              title="본문이 없어요."
              description={isClosed ? undefined : "고치기 탭에서 목표와 완료 기준을 적어 주면 Claude 가 더 정확히 일해요."}
            />
          )
          : <div className={styles.body}><MarkdownView text={body} /></div>}
      </Section>
      {checklist.source === ChecklistSource.BODY
        ? null
        : (
          <Section
            card={false}
            divided
            title="완료 기준"
            description={checklist.source === ChecklistSource.COMMENT
              ? "본문에 없어 사람이 코멘트로 단 기준을 써요. 이 조건을 모두 채우면 일이 끝나요."
              : "이 조건을 모두 채우면 일이 끝난 거예요. 테스터가 하나씩 확인해요."}
          >
            {checklist.items.length === 0
              ? (
                <EmptyState
                  compact
                  title={isClosed ? "완료 기준 없이 닫힌 이슈예요." : "완료 기준이 없어요."}
                  description={isClosed ? undefined : "본문에 '## 완료 기준' 절을 두고 '- ' 목록으로 적어 주세요."}
                />
              )
              : (
                <ul className={styles.checklist}>
                  {checklist.items.map((item: string) => <li key={item}><MarkdownView text={item} inline /></li>)}
                </ul>
              )}
          </Section>
        )}
    </>
  );
}
