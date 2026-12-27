import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { findCommit } from "@/features/dashboard/utils/commits";
export type IssueCommitsView =
  | { readonly status: "pending" }
  | { readonly status: "empty" }
  | { readonly status: "success"; readonly sha: string | null };

export function useIssueCommits(issueNumber: number, sha: string | null): IssueCommitsView {
  const detailQuery = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  if (detailQuery.data.commits.length === 0) {
    return { status: "empty" };
  }
  if (sha === null) {
    return { status: "success", sha: detailQuery.data.commits[0].sha };
  }
  return { status: "success", sha: findCommit(detailQuery.data.commits, sha)?.sha ?? null };
}
