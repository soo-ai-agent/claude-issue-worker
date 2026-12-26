import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { type PersonGuideOfDetail, personGuideOfDetail } from "@/features/dashboard/utils/person";
import { stageOfDetail, stageSentence } from "@/features/dashboard/utils/stage";
import { commentsOfIssueAndPullRequest } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/issue-detail";
import type { PullRequest } from "@/types/github/pull-request";

export type IssueFrameView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | {
    readonly status: "success";
    readonly detail: IssueDetail;
    readonly state: StageState;
    // 사람이 할 일. 없으면 null
    readonly person: PersonGuideOfDetail | null;
    readonly openPullRequest: PullRequest | null;
    // 제목 아래 한 줄 판정
    readonly verdict: string;
    readonly isRefetchError: boolean;
  };

/** 제목 아래 한 줄 판정입니다. 닫힌 이슈는 PR 이 병합됐는지까지 붙여 끝이 어땠는지 알려 줘요. */
function verdictOfIssue(state: StageState, pullRequest: PullRequest | null): string {
  if (state.stage !== Stage.CLOSED || pullRequest === null) {
    return stageSentence(state);
  }
  return pullRequest.merged_at === null
    ? `PR #${pullRequest.number} 은 병합되지 않았어요`
    : `PR #${pullRequest.number} 병합됨`;
}

/** 이슈 화면의 틀(제목, 판정, 옆 요약)이 그릴 값입니다. */
export function useIssueFrame(issueNumber: number): IssueFrameView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending) {
    return { status: "pending" };
  }
  if (detailQuery.isLoadingError) {
    return { status: "error", error: detailQuery.error };
  }
  const state: StageState = stageOfDetail(detailQuery.data);
  return {
    status: "success",
    detail: detailQuery.data,
    state: state,
    person: personGuideOfDetail(state, commentsOfIssueAndPullRequest(detailQuery.data)),
    openPullRequest: detailQuery.data.pullRequest?.state === "open" ? detailQuery.data.pullRequest : null,
    verdict: verdictOfIssue(state, detailQuery.data.pullRequest),
    isRefetchError: detailQuery.isRefetchError,
  };
}
