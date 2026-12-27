import { issueDetailOptions } from "@/lib/github/issue";
import { useQuery } from "@tanstack/react-query";
import type { Issue } from "@/types/github";

export type IssueEditView = { status: "pending" } | { status: "success"; issue: Issue };

export function useIssueEdit(issueNumber: number): IssueEditView {
  const detailQuery = useQuery(issueDetailOptions(issueNumber));
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  return { status: "success", issue: detailQuery.data.issue };
}
