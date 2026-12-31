import { useQuery } from "@tanstack/react-query";

import type { TestRow } from "@/features/tests/types";
import { findRunPr, makeTestRows } from "@/features/tests/utils/tests";
import { testCommentsOptions, testRunsOptions } from "@/lib/github/tests";
import type { Comment, WorkflowRun } from "@/types/github";

type TestRows =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "absent" }
  | {
      status: "success";
      rows: TestRow[];
      commentsByPr: Map<number, Comment[]>;
      isRefetchError: boolean;
    };

export function useTestRows(): TestRows {
  const runsQuery = useQuery(testRunsOptions());
  const runs = runsQuery.data ?? [];
  const prs = getRunPrs(runs);
  const hasPrs = prs.length > 0;
  const commentsQuery = useQuery({
    ...testCommentsOptions(prs),
    enabled: runsQuery.isSuccess && hasPrs,
  });

  // 꺼 둔(enabled: false) 조회는 isPending 이 늘 true 다
  if (runsQuery.isPending || (hasPrs && commentsQuery.isPending)) {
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
  const commentsByPr = commentsQuery.data ?? new Map<number, Comment[]>();
  return {
    status: "success",
    rows: makeTestRows(runs, commentsByPr),
    commentsByPr,
    isRefetchError: runsQuery.isRefetchError || commentsQuery.isRefetchError,
  };
}

function getRunPrs(runs: WorkflowRun[]): number[] {
  const prs = new Set<number>();
  for (const run of runs) {
    const pr = findRunPr(run);
    if (pr !== null) {
      prs.add(pr);
    }
  }
  return [...prs].sort((left, right) => left - right);
}
