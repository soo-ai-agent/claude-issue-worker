import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { findCommit } from "@/features/dashboard/utils/commits";
import type { IssueDetail } from "@/types/issue-detail";

export type IssueCommitsView =
  | { readonly status: "pending" }
  | { readonly status: "empty" }
  | { readonly status: "success"; readonly sha: string | null };

export function useIssueCommits(issueNumber: number, sha: string | null): IssueCommitsView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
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
