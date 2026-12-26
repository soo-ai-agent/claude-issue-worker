import type { TestsSummary } from "@/features/tests/types/tests-summary";
import type { TestRow } from "@/features/tests/types/test-row";
import { TestVerdict } from "@/features/tests/types/test-verdict";
import { verdictCounts } from "@/features/tests/utils/tests";

/** 실행 목록(최근 것부터)에서 개요 탭이 그릴 판정 모음을 셉니다. */
export function testsSummaryOf(rows: readonly TestRow[]): TestsSummary {
  const counts: Record<TestVerdict, number> = verdictCounts(rows);
  const finished: number = Object.values(counts).reduce((sum: number, count: number): number => sum + count, 0);
  // 판정 없음은 결과를 모르는 실행이라 통과율에서 뺀다
  const judged: number = finished - counts[TestVerdict.NONE];
  return {
    counts: counts,
    finished: finished,
    passPercent: judged === 0 ? null : Math.round((counts[TestVerdict.PASSED] / judged) * 100),
    running: rows.filter((row: TestRow): boolean => row.run.status !== "completed"),
    lastFinished: rows.find((row: TestRow): boolean => row.run.status === "completed") ?? null,
  };
}
