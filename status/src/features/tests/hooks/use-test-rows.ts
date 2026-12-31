import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import type { TestRow } from "@/features/tests/types/test-row";
import { findRunPr, makeTestRows } from "@/features/tests/utils/tests";
import { testCommentsOptions } from "@/lib/github/tests";
import type { Comment } from "@/types/github/comment";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { useGetTestRuns } from "@/hooks/use-get-test-runs";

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
  const runsQuery: UseQueryResult<WorkflowRun[] | null, Error> = useGetTestRuns();
  const runs: WorkflowRun[] = runsQuery.data ?? [];
  const prs: number[] = getRunPrs(runs);
  const hasPrs: boolean = prs.length > 0;
  const commentsQuery: UseQueryResult<Map<number, Comment[]>, Error> = useQuery({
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
  const commentsByPr: Map<number, Comment[]> = commentsQuery.data ?? new Map<number, Comment[]>();
  return {
    status: "success",
    rows: makeTestRows(runs, commentsByPr),
    commentsByPr,
    isRefetchError: runsQuery.isRefetchError || commentsQuery.isRefetchError,
  };
}

function getRunPrs(runs: readonly WorkflowRun[]): number[] {
  const prs: Set<number> = new Set<number>();
  for (const run of runs) {
    const pr: number | null = findRunPr(run);
    if (pr !== null) {
      prs.add(pr);
    }
  }
  return [...prs].sort((left: number, right: number): number => left - right);
}
