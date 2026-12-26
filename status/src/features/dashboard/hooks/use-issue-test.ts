import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { pullRequestNumbers, testRunsOfIssue } from "@/features/dashboard/utils/stage";
import { isTesterCommit } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/issue-detail";
import type { Comment } from "@/types/github/comment";
import type { Commit } from "@/types/github/commit";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { isTestComment } from "@/utils/comment-kind";

// 불러오는 중과 실패는 이슈 틀(IssueFrame)이 그린다. 탭은 다 읽은 뒤에만 그려진다
export type IssueTestView =
  | { readonly status: "pending" }
  | {
    readonly status: "success";
    readonly isClosed: boolean;
    readonly comments: readonly Comment[];
    // 테스터가 올린 커밋 수와 그 첫 커밋 번호. 없으면 0 과 null
    readonly testerCommitCount: number;
    readonly firstTesterSha: string | null;
  };

export function useIssueTest(issueNumber: number): IssueTestView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const testRuns: WorkflowRun[] = testRunsOfIssue(detailQuery.data.runs, detailQuery.data.issue.number, pullRequestNumbers(detailQuery.data.pullRequest));
  const testerCommits: Commit[] = detailQuery.data.commits.filter((commit: Commit): boolean => isTesterCommit(commit, testRuns));
  return {
    status: "success",
    isClosed: detailQuery.data.issue.state === "closed",
    comments: detailQuery.data.pullRequestComments.filter(isTestComment),
    testerCommitCount: testerCommits.length,
    firstTesterSha: testerCommits[0]?.sha ?? null,
  };
}
