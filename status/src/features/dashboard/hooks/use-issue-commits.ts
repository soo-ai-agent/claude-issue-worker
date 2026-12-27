import { issueDetailOptions } from "@/lib/github/issue";
import { useQuery } from "@tanstack/react-query";
import { findCommit } from "@/features/dashboard/utils/commits";
export type IssueCommitsView =
  { status: "pending" } | { status: "empty" } | { status: "success"; sha: string | null };

export function useIssueCommits(issueNumber: number, sha: string | null): IssueCommitsView {
  const detailQuery = useQuery(issueDetailOptions(issueNumber));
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
