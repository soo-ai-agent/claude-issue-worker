import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import type { IssueChecklist } from "@/features/dashboard/types/issue-checklist";
import { getIssueChecklist } from "@/features/dashboard/utils/issue-checklist";
import type { IssueDetail } from "@/types/issue-detail";

export type IssueBodyView =
  | { readonly status: "pending" }
  | { readonly status: "success"; readonly isClosed: boolean; readonly body: string; readonly checklist: IssueChecklist };

export function useIssueBody(issueNumber: number): IssueBodyView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  return {
    status: "success",
    isClosed: detailQuery.data.issue.state === "closed",
    body: (detailQuery.data.issue.body ?? "").trim(),
    checklist: getIssueChecklist(detailQuery.data),
  };
}
