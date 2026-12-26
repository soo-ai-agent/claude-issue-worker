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

const CODE_SECTION_START: string = "\n## 바뀐 코드\n";

export type IssueOverviewView =
  | { readonly status: "pending" }
  | {
    readonly status: "success";
    readonly issue: Issue;
    readonly state: StageState;
    readonly rounds: Partial<Record<Stage, number>>;
    readonly run: WorkflowRun | null;
    readonly activity: Comment | null;
    readonly openStopLine: string | null;
    readonly results: readonly Comment[];
    readonly hasCodeSection: boolean;
  };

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
