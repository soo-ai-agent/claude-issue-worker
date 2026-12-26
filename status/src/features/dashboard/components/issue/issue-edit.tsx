import type { JSX } from "react";

import { IssueEditForm } from "@/features/dashboard/components/issue/issue-edit-form";
import { type IssueEditView, useIssueEdit } from "@/features/dashboard/hooks/use-issue-edit";

/** 이슈의 고치기 탭입니다. */
export function IssueEdit({ issueNumber }: { readonly issueNumber: number }): JSX.Element {
  const view: IssueEditView = useIssueEdit(issueNumber);
  if (view.status === "pending") {
    return <></>;
  }
  // 다른 이슈로 옮겨 가면 key 로 고치던 제목과 본문을 버리고 그 이슈의 글로 새로 시작한다
  return <IssueEditForm key={view.issue.number} issue={view.issue} />;
}
