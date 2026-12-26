import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { PullRequestPhase } from "@/features/dashboard/types/pull-request-phase";
import { unreviewedHeadOf } from "@/features/dashboard/utils/merge-block";
import { phaseOfPullRequest } from "@/features/dashboard/utils/pull-request-phase";
import type { IssueDetail } from "@/types/issue-detail";
import type { Comment } from "@/types/github/comment";
import type { PullRequest } from "@/types/github/pull-request";

const CI_FIX_START: string = "## 🛠";
const GATE_START: string = "## 🚦";

// 불러오는 중과 실패는 이슈 틀(IssueFrame)이 그린다. 탭은 다 읽은 뒤에만 그려진다
export type IssuePullRequestView =
  | { readonly status: "pending" }
  // 이 이슈에 PR 이 없다
  | { readonly status: "empty"; readonly isClosed: boolean }
  | {
    readonly status: "success";
    readonly detail: IssueDetail;
    readonly pullRequest: PullRequest;
    readonly phase: PullRequestPhase;
    // 리뷰 뒤에 올라와 테스트와 리뷰를 거치지 않은 맨 앞 커밋. 없으면 null
    readonly unreviewed: string | null;
    // CI 실패로 고친 기록
    readonly ciFixComments: readonly Comment[];
    // 병합 관문이 남긴 기록
    readonly gateComments: readonly Comment[];
  };

export function useIssuePullRequest(issueNumber: number): IssuePullRequestView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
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
    phase: phaseOfPullRequest(detailQuery.data.pullRequest),
    unreviewed: unreviewedHeadOf(detailQuery.data.pullRequest, detailQuery.data.pullRequestComments),
    ciFixComments: detailQuery.data.pullRequestComments.filter((comment: Comment): boolean => comment.body.startsWith(CI_FIX_START)),
    gateComments: detailQuery.data.pullRequestComments.filter((comment: Comment): boolean => comment.body.startsWith(GATE_START)),
  };
}
