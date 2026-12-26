import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import type { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { RESULT_START, findPersonGuide } from "@/features/dashboard/utils/person";
import { getDetailStage, findUnfinishedRun } from "@/features/dashboard/utils/stage";
import { findRunActivity, mergeAllComments, isStopComment, countRoundsByStage } from "@/features/dashboard/utils/work-rounds";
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

function getFirstLineText(comment: Comment): string {
  return (comment.body.split("\n")[0] ?? "").replace(/^(?:⚠️|#|\s)+/u, "");
}

export function useIssueOverview(issueNumber: number): IssueOverviewView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const state: StageState = getDetailStage(detailQuery.data);
  const run: WorkflowRun | null = findUnfinishedRun(detailQuery.data);
  const comments: Comment[] = mergeAllComments(detailQuery.data);
  const lastResult: Comment | null = comments.findLast((comment: Comment): boolean => comment.body.startsWith(RESULT_START)) ?? null;
  const lastStop: Comment | null = findPersonGuide(state) === null ? comments.findLast(isStopComment) ?? null : null;
  const openStop: Comment | null = lastStop !== null && (lastResult === null || lastStop.created_at > lastResult.created_at) ? lastStop : null;
  return {
    status: "success",
    issue: detailQuery.data.issue,
    state: state,
    rounds: countRoundsByStage(comments),
    run: run,
    activity: findRunActivity(comments, run) ?? null,
    openStopLine: openStop === null ? null : getFirstLineText(openStop),
    results: lastResult === null ? [] : [{ ...lastResult, body: lastResult.body.split(CODE_SECTION_START)[0] }],
    hasCodeSection: lastResult !== null && lastResult.body.includes(CODE_SECTION_START),
  };
}
