import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { getPullRequestNumbers, getIssueTestRuns } from "@/features/dashboard/utils/stage";
import { isTesterCommit } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/issue-detail";
import type { Comment } from "@/types/github/comment";
import type { Commit } from "@/types/github/commit";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { isTestComment } from "@/utils/comment-kind";

export type IssueTestView =
  | { readonly status: "pending" }
  | {
    readonly status: "success";
    readonly isClosed: boolean;
    readonly comments: readonly Comment[];
    readonly testerCommitCount: number;
    readonly firstTesterSha: string | null;
  };

export function useIssueTest(issueNumber: number): IssueTestView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const testRuns: WorkflowRun[] = getIssueTestRuns(detailQuery.data.runs, detailQuery.data.issue.number, getPullRequestNumbers(detailQuery.data.pullRequest));
  const testerCommits: Commit[] = detailQuery.data.commits.filter((commit: Commit): boolean => isTesterCommit(commit, testRuns));
  return {
    status: "success",
    isClosed: detailQuery.data.issue.state === "closed",
    comments: detailQuery.data.pullRequestComments.filter(isTestComment),
    testerCommitCount: testerCommits.length,
    firstTesterSha: testerCommits[0]?.sha ?? null,
  };
}
