import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/editor/hooks/use-get-issue-detail";
import { isNotFound } from "@/lib/error-message";
import type { IssueDetail } from "@/types/issue-detail";

export type IssueWorkbenchView =
  | { readonly status: "pending" }
  // 이 저장소에 없는 이슈다
  | { readonly status: "missing" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly detail: IssueDetail };

export function useIssueWorkbench(issueNumber: number): IssueWorkbenchView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending) {
    return { status: "pending" };
  }
  if (detailQuery.isLoadingError) {
    return isNotFound(detailQuery.error) ? { status: "missing" } : { status: "error", error: detailQuery.error };
  }
  return { status: "success", detail: detailQuery.data };
}
