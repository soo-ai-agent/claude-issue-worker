import { issueDetailOptions } from "@/lib/github/issue";
import { useQuery } from "@tanstack/react-query";
import { getPullRequestNumbers, getIssueTestRuns } from "@/features/dashboard/utils/stage";
import { isTesterCommit } from "@/features/dashboard/utils/work-rounds";
import { isTestComment } from "@/utils/comment-kind";
import type { Comment } from "@/types/github";

export type IssueTestView =
  | { status: "pending" }
  | {
      status: "success";
      isClosed: boolean;
      comments: Comment[];
      testerCommitCount: number;
      firstTesterSha: string | null;
    };

export function useIssueTest(issueNumber: number): IssueTestView {
  const detailQuery = useQuery(issueDetailOptions(issueNumber));
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const testRuns = getIssueTestRuns(
    detailQuery.data.runs,
    detailQuery.data.issue.number,
    getPullRequestNumbers(detailQuery.data.pullRequest),
  );
  const testerCommits = detailQuery.data.commits.filter((commit) =>
    isTesterCommit(commit, testRuns),
  );
  return {
    status: "success",
    isClosed: detailQuery.data.issue.state === "closed",
    comments: detailQuery.data.pullRequestComments.filter(isTestComment),
    testerCommitCount: testerCommits.length,
    firstTesterSha: testerCommits[0]?.sha ?? null,
  };
}
