import type { IssueDetail } from "@/types/issue-detail";

export function getIssueCodeRef(detail: IssueDetail): string {
  return detail.pullRequest?.head.sha ?? detail.commits.at(-1)?.sha ?? "HEAD";
}
