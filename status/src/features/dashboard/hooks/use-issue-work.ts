import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import { Stage } from "@/features/dashboard/types/stage";
import { Progress } from "@/features/dashboard/types/progress";
import type { WorkRound } from "@/features/dashboard/types/work-round";
import { readPlanTasks } from "@/features/dashboard/utils/checklist";
import { getPullRequestNumbers, getDetailStage, getIssueTestRuns } from "@/features/dashboard/utils/stage";
import { isPlanComment, makeWorkRounds } from "@/features/dashboard/utils/work-rounds";
export type IssueWorkView =
  | { readonly status: "pending" }
  | { readonly status: "success"; readonly isClosed: boolean; readonly rounds: readonly WorkRound[] };

export function useIssueWork(issueNumber: number): IssueWorkView {
  const detailQuery = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const state = getDetailStage(detailQuery.data);
  const isWorkerRunning = state.progress === Progress.RUNNING && state.stage === Stage.WORK;
  const testRuns = getIssueTestRuns(detailQuery.data.runs, detailQuery.data.issue.number, getPullRequestNumbers(detailQuery.data.pullRequest));
  const lastPlan = detailQuery.data.comments.findLast(isPlanComment) ?? null;
  const rounds = makeWorkRounds({
    commits: detailQuery.data.commits,
    taskTexts: lastPlan === null ? [] : readPlanTasks(lastPlan.body),
    pullRequestComments: detailQuery.data.pullRequestComments,
    testRuns: testRuns,
    isWorkerRunning: isWorkerRunning,
    planTime: lastPlan?.created_at ?? null,
  });
  return { status: "success", isClosed: detailQuery.data.issue.state === "closed", rounds: rounds };
}
