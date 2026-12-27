import { testCommentsOptions, testRunsOptions } from "@/lib/github/tests";
import { useQuery } from "@tanstack/react-query";
import { findRunPr, makeTestRows } from "@/features/tests/utils/tests";
import type { TestRow } from "@/features/tests/types";
import type { Comment, WorkflowRun } from "@/types/github";

export type TestRowsView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "absent" }
  | {
      status: "success";
      rows: TestRow[];
      commentsByPr: Map<number, Comment[]>;
      isRefetchError: boolean;
    };

const NO_RUNS: WorkflowRun[] = [];
const NO_COMMENTS = new Map<number, Comment[]>();

export function useTestRows(): TestRowsView {
  const runsQuery = useQuery(testRunsOptions());
  const runs = runsQuery.data ?? NO_RUNS;
  const runPrs = runs.map(findRunPr).filter((pr) => pr !== null);
  const prs = [...new Set(runPrs)].toSorted((left, right) => left - right);
  const commentsQuery = useQuery({
    ...testCommentsOptions(prs),
    enabled: runsQuery.isSuccess && prs.length > 0,
  });

  if (runsQuery.isPending || (prs.length > 0 && commentsQuery.isPending)) {
    return { status: "pending" };
  }
  if (runsQuery.isLoadingError) {
    return { status: "error", error: runsQuery.error };
  }
  if (commentsQuery.isLoadingError) {
    return { status: "error", error: commentsQuery.error };
  }
  if (runsQuery.data === null) {
    return { status: "absent" };
  }
  const commentsByPr = commentsQuery.data ?? NO_COMMENTS;
  return {
    status: "success",
    rows: makeTestRows(runs, commentsByPr),
    commentsByPr,
    isRefetchError: runsQuery.isRefetchError || commentsQuery.isRefetchError,
  };
}
