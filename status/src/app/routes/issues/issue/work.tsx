import type { JSX } from "react";
import { useOutletContext } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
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
    <Section
      card={false}
      divided
      title="할 일과 커밋"
      description="계획의 할 일마다 일꾼이 올린 커밋을 묶어 보여 줘요. 커밋을 펼치면 바뀐 파일이 나오고, 「변경 보기」는 그 커밋의 페이지로 가요."
    >
      {rounds.length === 0
        ? (
          <EmptyState
            title={detail.issue.state === "closed" ? "작업 기록 없이 닫힌 이슈예요." : "아직 작업 기록이 없어요."}
            description={detail.issue.state === "closed" ? undefined : "계획이 서고 일꾼이 첫 커밋을 올리면 회차별로 쌓여요."}
          />
        )
        : null}
      {rounds.map((round: WorkRound) => <WorkRoundSection key={round.round} round={round} issueNumber={detail.issue.number} />)}
    </Section>
  );
}
