import type { UseQueryResult } from "@tanstack/react-query";

import { useGetTestComments } from "@/features/tests/hooks/use-get-test-comments";
import { useGetTestRuns } from "@/features/tests/hooks/use-get-test-runs";
import type { TestRow } from "@/features/tests/types/test-row";
import { prOfTestRun, testRows } from "@/features/tests/utils/tests";
import type { Comment } from "@/types/github/comment";
import type { WorkflowRun } from "@/types/github/workflow-run";

export type TestRowsView =
  | { readonly status: "pending" }
  // 처음 읽기에 실패했다. 실행이나 결과 코멘트 가운데 하나라도 못 읽으면 판정을 믿을 수 없다
  | { readonly status: "error"; readonly error: Error }
  // 테스터를 쓰지 않는 저장소
  | { readonly status: "absent" }
  | {
    readonly status: "success";
    readonly rows: readonly TestRow[];
    // PR 마다 테스터 결과 코멘트. 오래된 것부터
    readonly commentsByPr: ReadonlyMap<number, readonly Comment[]>;
    readonly isRefetchError: boolean;
  };

const NO_RUNS: readonly WorkflowRun[] = [];
const NO_COMMENTS: ReadonlyMap<number, readonly Comment[]> = new Map();

/** 최근 테스트 실행과 각 실행의 결과 코멘트입니다. 테스트 화면의 탭들이 함께 써요. */
export function useTestRows(): TestRowsView {
  const runsQuery: UseQueryResult<readonly WorkflowRun[] | null, Error> = useGetTestRuns();
  const runs: readonly WorkflowRun[] = runsQuery.data ?? NO_RUNS;
  const runPrs: number[] = runs.map(prOfTestRun).filter((pr: number | null): pr is number => pr !== null);
  const prs: number[] = [...new Set(runPrs)].toSorted((a: number, b: number): number => a - b);
  const commentsQuery: UseQueryResult<ReadonlyMap<number, readonly Comment[]>, Error> = useGetTestComments(prs, runsQuery.isSuccess && prs.length > 0);

  // 아직 받는 중이다. 코멘트는 볼 PR 이 있을 때만 기다린다
  if (runsQuery.isPending || (prs.length > 0 && commentsQuery.isPending)) {
    return { status: "pending" };
  }
  // 한 번도 받지 못하고 실패했다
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
    rows: testRows(runs, commentsByPr),
    commentsByPr: commentsByPr,
    isRefetchError: runsQuery.isRefetchError || commentsQuery.isRefetchError,
  };
}
