import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { branchOfIssue } from "@/config/dashboard";
import { Workbench } from "@/features/editor/components/files/workbench";
import { type IssueWorkbenchView, useIssueWorkbench } from "@/features/editor/hooks/use-issue-workbench";
import type { FilesParts } from "@/features/editor/types/files-parts";

/** 이슈를 읽어 그 이슈의 작업 브랜치를 엽니다. */
export function IssueWorkbench({issueNumber, parts}: { issueNumber: number; parts: FilesParts }): JSX.Element {
  const view: IssueWorkbenchView = useIssueWorkbench(issueNumber);
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "missing") {
    return (
      <EmptyState
        compact
        title="이 이슈를 찾지 못했어요."
        description={<>이슈 <span className="data">#{issueNumber}</span> 가 이 저장소에 없어요. 위에서 다른 코드를 골라 주세요.</>}
      />
    );
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return <Workbench branch={branchOfIssue(issueNumber)} detail={view.detail} parts={parts} />;
}
