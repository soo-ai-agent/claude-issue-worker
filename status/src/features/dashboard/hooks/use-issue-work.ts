import type { UseQueryResult } from "@tanstack/react-query";

import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { Progress } from "@/features/dashboard/types/progress";
import type { WorkRound } from "@/features/dashboard/types/work-round";
import { tasksOfPlan } from "@/features/dashboard/utils/checklist";
import { pullRequestNumbers, stageOfDetail, testRunsOfIssue } from "@/features/dashboard/utils/stage";
import { isPlanComment, workRounds } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/issue-detail";
import type { Comment } from "@/types/github/comment";
import type { WorkflowRun } from "@/types/github/workflow-run";

// 불러오는 중과 실패는 이슈 틀(IssueFrame)이 그린다. 탭은 다 읽은 뒤에만 그려진다
export type IssueWorkView =
  | { readonly status: "pending" }
  | { readonly status: "success"; readonly isClosed: boolean; readonly rounds: readonly WorkRound[] };

export function useIssueWork(issueNumber: number): IssueWorkView {
  const detailQuery: UseQueryResult<IssueDetail, Error> = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const state: StageState = stageOfDetail(detailQuery.data);
  const workerIsRunning: boolean = state.progress === Progress.RUNNING && state.stage === Stage.WORK;
  const testRuns: WorkflowRun[] = testRunsOfIssue(detailQuery.data.runs, detailQuery.data.issue.number, pullRequestNumbers(detailQuery.data.pullRequest));
  const lastPlan: Comment | null = detailQuery.data.comments.findLast(isPlanComment) ?? null;
  const rounds: WorkRound[] = workRounds(
    detailQuery.data.commits,
    lastPlan === null ? [] : tasksOfPlan(lastPlan.body),
    detailQuery.data.pullRequestComments,
    testRuns,
    workerIsRunning,
    lastPlan?.created_at ?? null,
  );
  return { status: "success", isClosed: detailQuery.data.issue.state === "closed", rounds: rounds };
}
