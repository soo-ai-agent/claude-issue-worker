import { issueDetailOptions } from "@/lib/github/issue";
import { useQuery } from "@tanstack/react-query";
import { getIssueChecklist } from "@/features/dashboard/utils/issue-checklist";
import type { IssueChecklist } from "@/features/dashboard/types";

export type IssueBodyView =
  | { status: "pending" }
  | { status: "success"; isClosed: boolean; body: string; checklist: IssueChecklist };

export function useIssueBody(issueNumber: number): IssueBodyView {
  const detailQuery = useQuery(issueDetailOptions(issueNumber));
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
