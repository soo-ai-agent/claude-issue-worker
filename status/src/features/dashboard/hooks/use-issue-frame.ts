import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { type PersonGuideWithReason, findGuideWithReason } from "@/features/dashboard/utils/person";
import { getDetailStage, makeStageSentence } from "@/features/dashboard/utils/stage";
import { mergeAllComments } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/issue-detail";
import type { PullRequest } from "@/types/github/pull-request";

export type IssueFrameView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | {
      status: "success";
      detail: IssueDetail;
      state: StageState;
      personTodo: PersonGuideWithReason | null;
      openPullRequest: PullRequest | null;
      statusSentence: string;
      isRefetchError: boolean;
    };

function getStatusSentence(state: StageState, pullRequest: PullRequest | null): string {
  if (state.stage !== Stage.CLOSED || pullRequest === null) {
    return makeStageSentence(state);
  }
  return pullRequest.merged_at === null
    ? `PR #${pullRequest.number} 은 병합되지 않았어요`
    : `PR #${pullRequest.number} 병합됨`;
}

export function useIssueFrame(issueNumber: number): IssueFrameView {
  const detailQuery = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending) {
    return { status: "pending" };
  }
  if (detailQuery.isLoadingError) {
    return { status: "error", error: detailQuery.error };
  }
  const state = getDetailStage(detailQuery.data);
  return {
    status: "success",
    detail: detailQuery.data,
    state,
    personTodo: findGuideWithReason(state, mergeAllComments(detailQuery.data)),
    openPullRequest:
      detailQuery.data.pullRequest?.state === "open" ? detailQuery.data.pullRequest : null,
    statusSentence: getStatusSentence(state, detailQuery.data.pullRequest),
    isRefetchError: detailQuery.isRefetchError,
  };
}
