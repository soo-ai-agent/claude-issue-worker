import { issueDetailOptions } from "@/lib/github/issue";
import { useQuery } from "@tanstack/react-query";
import { isNotFound } from "@/lib/error-message";
import type { IssueDetail } from "@/types/shared";

export type IssueWorkbenchView =
  | { status: "pending" }
  | { status: "missing" }
  | { status: "error"; error: Error }
  | { status: "success"; detail: IssueDetail };

export function useIssueWorkbench(issueNumber: number): IssueWorkbenchView {
  const detailQuery = useQuery(issueDetailOptions(issueNumber));
  if (detailQuery.isPending) {
    return { status: "pending" };
  }
  if (detailQuery.isLoadingError) {
    return isNotFound(detailQuery.error)
      ? { status: "missing" }
      : { status: "error", error: detailQuery.error };
  }
  return { status: "success", detail: detailQuery.data };
}
