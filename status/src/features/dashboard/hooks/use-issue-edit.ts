import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import type { Issue } from "@/types/github/issue";

export type IssueEditView =
  | { status: "pending" }
  | { status: "success"; issue: Issue };

export function useIssueEdit(issueNumber: number): IssueEditView {
  const detailQuery = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  return { status: "success", issue: detailQuery.data.issue };
}
