import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { WorkRoundSection } from "@/features/dashboard/components/work-round-section";
import { Progress, Stage, type StageState } from "@/features/dashboard/types/stage";
import type { WorkRound } from "@/features/dashboard/types/work-round";
import { tasksOfPlan } from "@/features/dashboard/utils/checklist";
import { pullRequestNumbers, stageOfDetail, testRunsOfIssue } from "@/features/dashboard/utils/stage";
import { isPlanComment, workRounds } from "@/features/dashboard/utils/work-rounds";
import type { IssueDetail } from "@/types/dashboard";
import type { Comment, WorkflowRun } from "@/types/github";


export function IssueWorkRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const state: StageState = stageOfDetail(detail);
  const workerIsRunning: boolean = state.progress === Progress.RUNNING && state.stage === Stage.WORK;
  const testRuns: WorkflowRun[] = testRunsOfIssue(
    detail.runs, detail.issue.number, pullRequestNumbers(detail.pullRequest),
  );
  const lastPlan: Comment | undefined = detail.comments.findLast(isPlanComment);
  const rounds: WorkRound[] = workRounds(
    detail.commits,
    lastPlan === undefined ? [] : tasksOfPlan(lastPlan.body),
    detail.pullRequestComments,
    testRuns,
    workerIsRunning,
    lastPlan?.created_at ?? null,
  );
  return (
    <>
      {rounds.map((round: WorkRound) => <WorkRoundSection key={round.round} round={round} />)}
    </>
  );
}
