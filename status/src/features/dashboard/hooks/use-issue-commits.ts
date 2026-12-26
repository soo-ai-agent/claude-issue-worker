import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { findCommit } from "@/features/dashboard/utils/commits";
import type { IssueDetail } from "@/types/issue-detail";

// 불러오는 중과 실패는 이슈 틀(IssueFrame)이 그린다. 탭은 다 읽은 뒤에만 그려진다
export type IssueCommitsView =
  | { readonly status: "pending" }
  // 이 이슈에 커밋이 아직 없다
  | { readonly status: "empty" }
  // 보여 줄 커밋의 번호. 주소의 커밋이 이 이슈의 것이 아니면 null
  | { readonly status: "success"; readonly sha: string | null };

/** 커밋 탭이 보여 줄 커밋을 고릅니다. 주소에 커밋이 없으면(sha 가 null) 가장 먼저 한 커밋이에요. */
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
