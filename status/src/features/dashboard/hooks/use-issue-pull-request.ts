import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { PullRequestPhase } from "@/features/dashboard/types/pull-request-phase";
import { findUnreviewedSha } from "@/features/dashboard/utils/merge-block";
import { getPullRequestPhase } from "@/features/dashboard/utils/pull-request-phase";
import type { IssueDetail } from "@/types/issue-detail";
import type { Comment } from "@/types/github/comment";
import type { PullRequest } from "@/types/github/pull-request";

const CI_FIX_START = "## 🛠";
const GATE_START = "## 🚦";

export type IssuePullRequestView =
  | { status: "pending" }
  | { status: "empty"; isClosed: boolean }
  | {
      status: "success";
      detail: IssueDetail;
      pullRequest: PullRequest;
      phase: PullRequestPhase;
      unreviewedSha: string | null;
      ciFixComments: Comment[];
      gateComments: Comment[];
    };

export function useIssuePullRequest(issueNumber: number): IssuePullRequestView {
  const detailQuery = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  if (detailQuery.data.pullRequest === null) {
    return { status: "empty", isClosed: detailQuery.data.issue.state === "closed" };
  }
  return {
    status: "success",
    detail: detailQuery.data,
    pullRequest: detailQuery.data.pullRequest,
    phase: getPullRequestPhase(detailQuery.data.pullRequest),
    unreviewedSha: findUnreviewedSha(
      detailQuery.data.pullRequest,
      detailQuery.data.pullRequestComments,
    ),
    ciFixComments: detailQuery.data.pullRequestComments.filter((comment) =>
      comment.body.startsWith(CI_FIX_START),
    ),
    gateComments: detailQuery.data.pullRequestComments.filter((comment) =>
      comment.body.startsWith(GATE_START),
    ),
  };
}
