import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import type { IssueDetail } from "@/types/issue-detail";
import type { Issue } from "@/types/github/issue";

export type IssueEditView =
  | { readonly status: "pending" }
  | { readonly status: "success"; readonly issue: Issue };

export function useIssueEdit(issueNumber: number): IssueEditView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  return { status: "success", issue: detailQuery.data.issue };
}
