import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import type { IssueChecklist } from "@/features/dashboard/types/issue-checklist";
import { getIssueChecklist } from "@/features/dashboard/utils/issue-checklist";
export type IssueBodyView =
  | { status: "pending" }
  | { status: "success"; isClosed: boolean; body: string; checklist: IssueChecklist };

export function useIssueBody(issueNumber: number): IssueBodyView {
  const detailQuery = useGetIssueDetail(issueNumber);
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
