import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import type { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { RESULT_START, personGuide } from "@/features/dashboard/utils/person";
import { stageOfDetail, unfinishedRunOfDetail } from "@/features/dashboard/utils/stage";
import { activityOfRun, commentsOfIssueAndPullRequest, isStopComment, roundsByStage } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/issue-detail";
import type { Comment } from "@/types/github/comment";
import type { Issue } from "@/types/github/issue";
import type { WorkflowRun } from "@/types/github/workflow-run";

// 일꾼 보고 끝의 「바뀐 코드」 절(커밋별 diff)은 커밋 탭이 보여 주므로 개요에서는 그 앞까지만 그린다. logs.ts 와 같은 절 제목
const CODE_SECTION_START: string = "\n## 바뀐 코드\n";

// 불러오는 중과 실패는 이슈 틀(IssueFrame)이 그린다. 탭은 다 읽은 뒤에만 그려진다
export type IssueOverviewView =
  | { readonly status: "pending" }
  | {
    readonly status: "success";
    readonly issue: Issue;
    readonly state: StageState;
    readonly rounds: Partial<Record<Stage, number>>;
    // 이 이슈의 끝나지 않은 역할 실행
    readonly run: WorkflowRun | null;
    readonly activity: Comment | null;
    // 아직 사람이 봐야 하는 멈춤 알림의 첫 줄
    readonly openStopLine: string | null;
    // 마지막 실행 결과 보고. 「바뀐 코드」 절 앞까지만 담는다
    readonly results: readonly Comment[];
    readonly hasCodeSection: boolean;
  };

/** 멈춤 알림의 첫 줄에서 머리 표시(⚠️, #)를 떼어 한 줄로 돌려줍니다. */
function firstLineOfStop(comment: Comment): string {
  return (comment.body.split("\n")[0] ?? "").replace(/^(?:⚠️|#|\s)+/u, "");
}

export function useIssueOverview(issueNumber: number): IssueOverviewView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const state: StageState = stageOfDetail(detailQuery.data);
  const run: WorkflowRun | null = unfinishedRunOfDetail(detailQuery.data);
  const comments: Comment[] = commentsOfIssueAndPullRequest(detailQuery.data);
  const result: Comment | null = comments.findLast((comment: Comment): boolean => comment.body.startsWith(RESULT_START)) ?? null;
  // 마지막 실행 결과보다 나중에 남은 멈춤 알림만 아직 사람이 볼 일로 친다
  // 사람이 할 일이 있는 이슈는 머리의 카드(issue-frame)가 무슨 일 / 왜 / 할 일을 이미 보여 주므로 여기서는 뺀다
  const stop: Comment | null = personGuide(state) === null ? comments.findLast(isStopComment) ?? null : null;
  const openStop: Comment | null = stop !== null && (result === null || stop.created_at > result.created_at) ? stop : null;
  return {
    status: "success",
    issue: detailQuery.data.issue,
    state: state,
    rounds: roundsByStage(comments),
    run: run,
    activity: activityOfRun(comments, run) ?? null,
    openStopLine: openStop === null ? null : firstLineOfStop(openStop),
    results: result === null ? [] : [{ ...result, body: result.body.split(CODE_SECTION_START)[0] }],
    hasCodeSection: result !== null && result.body.includes(CODE_SECTION_START),
  };
}
