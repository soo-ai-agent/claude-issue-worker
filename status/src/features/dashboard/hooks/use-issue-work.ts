import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { Progress } from "@/features/dashboard/types/progress";
import type { WorkRound } from "@/features/dashboard/types/work-round";
import { readPlanTasks } from "@/features/dashboard/utils/checklist";
import { getPullRequestNumbers, getDetailStage, getIssueTestRuns } from "@/features/dashboard/utils/stage";
import { isPlanComment, makeWorkRounds } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/issue-detail";
import type { Comment } from "@/types/github/comment";
import type { WorkflowRun } from "@/types/github/workflow-run";

export type IssueWorkView =
  | { readonly status: "pending" }
  | { readonly status: "success"; readonly isClosed: boolean; readonly rounds: readonly WorkRound[] };

export function useIssueWork(issueNumber: number): IssueWorkView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const state: StageState = getDetailStage(detailQuery.data);
  const isWorkerRunning: boolean = state.progress === Progress.RUNNING && state.stage === Stage.WORK;
  const testRuns: WorkflowRun[] = getIssueTestRuns(detailQuery.data.runs, detailQuery.data.issue.number, getPullRequestNumbers(detailQuery.data.pullRequest));
  const lastPlan: Comment | null = detailQuery.data.comments.findLast(isPlanComment) ?? null;
  const rounds: WorkRound[] = makeWorkRounds({
    commits: detailQuery.data.commits,
    taskTexts: lastPlan === null ? [] : readPlanTasks(lastPlan.body),
    pullRequestComments: detailQuery.data.pullRequestComments,
    testRuns: testRuns,
    isWorkerRunning: isWorkerRunning,
    planTime: lastPlan?.created_at ?? null,
  });
  return { status: "success", isClosed: detailQuery.data.issue.state === "closed", rounds: rounds };
}
