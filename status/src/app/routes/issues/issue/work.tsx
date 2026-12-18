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

function tasksOfLastPlan(comments: readonly Comment[]): string[] {
  const planComments: Comment[] = comments.filter(isPlanComment);
  if (planComments.length === 0) {
    return [];
  }
  return tasksOfPlan(planComments[planComments.length - 1].body);
}

export function IssueWorkRoute(): JSX.Element {
  const detail: IssueDetail = useOutletContext<IssueDetail>();
  const state: StageState = stageOfDetail(detail);
  const workerIsRunning: boolean = state.progress === Progress.Running && state.stage === Stage.Work;
  const testRuns: WorkflowRun[] = testRunsOfIssue(
    detail.runs, detail.issue.number, pullRequestNumbers(detail.pullRequest),
  );
  const rounds: WorkRound[] = workRounds(
    detail.commits, tasksOfLastPlan(detail.comments), detail.pullRequestComments, testRuns, workerIsRunning,
  );
  return (
    <>
      {rounds.map((round: WorkRound) => <WorkRoundSection key={round.round} round={round} />)}
    </>
  );
}
