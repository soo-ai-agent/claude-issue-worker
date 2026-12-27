import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { getPullRequestNumbers, getIssueTestRuns } from "@/features/dashboard/utils/stage";
import { isTesterCommit } from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github/comment";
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
  const detailQuery = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const testRuns = getIssueTestRuns(detailQuery.data.runs, detailQuery.data.issue.number, getPullRequestNumbers(detailQuery.data.pullRequest));
  const testerCommits = detailQuery.data.commits.filter((commit) => isTesterCommit(commit, testRuns));
  return {
    status: "success",
    isClosed: detailQuery.data.issue.state === "closed",
    comments: detailQuery.data.pullRequestComments.filter(isTestComment),
    testerCommitCount: testerCommits.length,
    firstTesterSha: testerCommits[0]?.sha ?? null,
  };
}
