import { useGetIssueDetail } from "@/features/dashboard/hooks/use-get-issue-detail";
import type { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { RESULT_START, findPersonGuide } from "@/features/dashboard/utils/person";
import { getDetailStage, findUnfinishedRun } from "@/features/dashboard/utils/stage";
import { findRunActivity, mergeAllComments, isStopComment, countRoundsByStage } from "@/features/dashboard/utils/work-rounds";
import type { Comment } from "@/types/github/comment";
import type { Issue } from "@/types/github/issue";
import type { WorkflowRun } from "@/types/github/workflow-run";

const CODE_SECTION_START = "\n## 바뀐 코드\n";
const HEADING_MARKS_START = /^(?:⚠️|#|\s)+/u;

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
  return comment.body.split("\n")[0].replace(HEADING_MARKS_START, "");
}

function removeCodeSection(result: Comment): Comment {
  return { ...result, body: result.body.split(CODE_SECTION_START)[0] };
}

function findOpenStop(state: StageState, comments: readonly Comment[], lastResult: Comment | null): Comment | null {
  if (findPersonGuide(state) !== null) {
    return null;
  }
  const lastStop = comments.findLast(isStopComment) ?? null;
  if (lastStop === null || lastResult === null) {
    return lastStop;
  }
  return lastStop.created_at > lastResult.created_at ? lastStop : null;
}

export function useIssueOverview(issueNumber: number): IssueOverviewView {
  const detailQuery = useGetIssueDetail(issueNumber);
  if (detailQuery.isPending || detailQuery.isLoadingError) {
    return { status: "pending" };
  }
  const state = getDetailStage(detailQuery.data);
  const run = findUnfinishedRun(detailQuery.data);
  const comments = mergeAllComments(detailQuery.data);
  const lastResult = comments.findLast((comment) => comment.body.startsWith(RESULT_START)) ?? null;
  const openStop = findOpenStop(state, comments, lastResult);
  return {
    status: "success",
    issue: detailQuery.data.issue,
    state: state,
    rounds: countRoundsByStage(comments),
    run: run,
    activity: findRunActivity(comments, run) ?? null,
    openStopLine: openStop === null ? null : getFirstLineText(openStop),
    results: lastResult === null ? [] : [removeCodeSection(lastResult)],
    hasCodeSection: lastResult !== null && lastResult.body.includes(CODE_SECTION_START),
  };
}
