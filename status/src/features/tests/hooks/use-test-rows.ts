import type { UseQueryResult } from "@tanstack/react-query";

import { useGetTestComments } from "@/features/tests/hooks/use-get-test-comments";
import { useGetTestRuns } from "@/features/tests/hooks/use-get-test-runs";
import type { TestRow } from "@/features/tests/types/test-row";
import { findRunPr, makeTestRows } from "@/features/tests/utils/tests";
import type { Comment } from "@/types/github/comment";
import type { WorkflowRun } from "@/types/github/workflow-run";

export type TestRowsView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "absent" }
  | {
    readonly status: "success";
    readonly rows: readonly TestRow[];
    readonly commentsByPr: ReadonlyMap<number, readonly Comment[]>;
    readonly isRefetchError: boolean;
  };

const NO_RUNS: readonly WorkflowRun[] = [];
const NO_COMMENTS: ReadonlyMap<number, readonly Comment[]> = new Map();

export function useTestRows(): TestRowsView {
  const runsQuery: UseQueryResult<readonly WorkflowRun[] | null, Error> = useGetTestRuns();
  const runs: readonly WorkflowRun[] = runsQuery.data ?? NO_RUNS;
  const runPrs: number[] = runs.map(findRunPr).filter((pr: number | null): pr is number => pr !== null);
  const prs: number[] = [...new Set(runPrs)].toSorted((left: number, right: number): number => left - right);
  const commentsQuery: UseQueryResult<ReadonlyMap<number, readonly Comment[]>, Error> = useGetTestComments(prs, runsQuery.isSuccess && prs.length > 0);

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
  const commentsByPr: ReadonlyMap<number, readonly Comment[]> = commentsQuery.data ?? NO_COMMENTS;
  return {
    status: "success",
    rows: makeTestRows(runs, commentsByPr),
    commentsByPr: commentsByPr,
    isRefetchError: runsQuery.isRefetchError || commentsQuery.isRefetchError,
  };
}
