import { issueDetailOptions } from "@/lib/github/issue";
import { useQuery } from "@tanstack/react-query";
import { readPlanTasks } from "@/features/dashboard/utils/checklist";
import {
  getPullRequestNumbers,
  getDetailStage,
  getIssueTestRuns,
} from "@/features/dashboard/utils/stage";
import { isPlanComment, makeWorkRounds } from "@/features/dashboard/utils/work-rounds";
import { Stage, Progress, type WorkRound } from "@/features/dashboard/types";

export type IssueWorkView =
  { status: "pending" } | { status: "success"; isClosed: boolean; rounds: WorkRound[] };

export function useIssueWork(issueNumber: number): IssueWorkView {
  const detailQuery = useQuery(issueDetailOptions(issueNumber));
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const state = getDetailStage(detailQuery.data);
  const isWorkerRunning = state.progress === Progress.RUNNING && state.stage === Stage.WORK;
  const testRuns = getIssueTestRuns(
    detailQuery.data.runs,
    detailQuery.data.issue.number,
    getPullRequestNumbers(detailQuery.data.pullRequest),
  );
  const lastPlan = detailQuery.data.comments.findLast(isPlanComment) ?? null;
  const rounds = makeWorkRounds({
    commits: detailQuery.data.commits,
    taskTexts: lastPlan === null ? [] : readPlanTasks(lastPlan.body),
    pullRequestComments: detailQuery.data.pullRequestComments,
    testRuns,
    isWorkerRunning,
    planTime: lastPlan?.created_at ?? null,
  });
  return { status: "success", isClosed: detailQuery.data.issue.state === "closed", rounds };
}
