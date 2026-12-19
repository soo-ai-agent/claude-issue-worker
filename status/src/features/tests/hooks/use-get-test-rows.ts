import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchTestComments, fetchTestRuns, testQueryKeys } from "@/api/tests";
import { LIVE_INTERVAL_MS, RELOAD_INTERVAL_MS } from "@/config/dashboard";
import type { TestRow } from "@/features/tests/types/tests";
import { prOfTestRun, testRows } from "@/features/tests/utils/tests";
import type { Comment, WorkflowRun } from "@/types/github";

export interface TestRows {
  // 테스터를 쓰지 않는 저장소면 null
  readonly rows: readonly TestRow[] | null;
  // PR 마다 테스터 결과 코멘트. 오래된 것부터
  readonly commentsByPr: ReadonlyMap<number, readonly Comment[]>;
  readonly isPending: boolean;
  // 처음 읽기에 실패했다. 실행이나 결과 코멘트 가운데 하나라도 못 읽으면 판정을 믿을 수 없다
  readonly loadError: Error | null;
  readonly isRefetchError: boolean;
}

/** 최근 테스트 실행과 각 실행의 결과 코멘트입니다. 도는 테스트가 있으면 더 자주 읽어요. */
export function useGetTestRows(): TestRows {
  const runsQuery: UseQueryResult<readonly WorkflowRun[] | null, Error> = useQuery({
    queryKey: testQueryKeys.runs,
    queryFn: fetchTestRuns,
    refetchInterval: (query): number =>
      query.state.data?.some((run: WorkflowRun) => run.status !== "completed") ? LIVE_INTERVAL_MS * 2.5 : RELOAD_INTERVAL_MS,
  });
  const runs: readonly WorkflowRun[] = runsQuery.data ?? [];
  const prs: number[] = [...new Set(runs.map(prOfTestRun).filter((pr: number | null): pr is number => pr !== null))]
    .toSorted((a: number, b: number) => a - b);
  const commentsQuery: UseQueryResult<ReadonlyMap<number, readonly Comment[]>, Error> = useQuery({
    queryKey: testQueryKeys.comments(prs),
    queryFn: () => fetchTestComments(prs),
    enabled: runsQuery.isSuccess && prs.length > 0,
    refetchInterval: RELOAD_INTERVAL_MS,
    // PR 이 늘어 키가 바뀌어도 앞의 결과를 보이고 있는다
    placeholderData: (previous) => previous,
  });
  const comments: ReadonlyMap<number, readonly Comment[]> = commentsQuery.data ?? new Map();
  return {
    rows: runsQuery.data === null ? null : testRows(runs, comments),
    commentsByPr: comments,
    isPending: runsQuery.isPending || (prs.length > 0 && commentsQuery.isPending),
    loadError: runsQuery.isLoadingError ? runsQuery.error : commentsQuery.isLoadingError ? commentsQuery.error : null,
    isRefetchError: runsQuery.isRefetchError || commentsQuery.isRefetchError,
  };
}
