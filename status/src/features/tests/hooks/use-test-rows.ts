import { useQuery } from "@tanstack/react-query";

import type { TestRow } from "@/features/tests/types";
import { findRunPr, makeTestRows } from "@/features/tests/utils/tests";
import { testCommentsOptions, testRunsOptions } from "@/lib/github/tests";
import type { Comment, WorkflowRun } from "@/types/github";

type TestRows =
  | { status: "pending" }
  | { status: "error"; error: Error }
  // 저장소에 테스터 워크플로(claude-test.yml)가 없다
  | { status: "absent" }
  | {
      status: "success";
      rows: TestRow[];
      commentsByPr: Map<number, Comment[]>;
      isRefetchError: boolean;
    };

// 테스터가 돌린 실행과, 실행이 PR 에 남긴 결과 코멘트를 짝지어 돌려준다. E2E 테스트의 여러 화면이 함께 쓴다
export function useTestRows(): TestRows {
  const runsQuery = useQuery(testRunsOptions());
  const runs = runsQuery.data ?? [];
  const prs = getRunPrs(runs);
  const hasPrs = prs.length > 0;
  const commentsQuery = useQuery({
    ...testCommentsOptions(prs),
    enabled: runsQuery.isSuccess && hasPrs,
  });

  // PR 이 없으면 코멘트를 읽지 않으므로 기다리지 않는다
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

// 실행이 확인한 PR 번호. 겹치지 않게, 작은 번호부터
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
