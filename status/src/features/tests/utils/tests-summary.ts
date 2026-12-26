import type { TestsSummary } from "@/features/tests/types/tests-summary";
import type { TestRow } from "@/features/tests/types/test-row";
import { TestVerdict } from "@/features/tests/types/test-verdict";
import { countVerdicts } from "@/features/tests/utils/tests";

export function makeTestsSummary(rows: readonly TestRow[]): TestsSummary {
  const counts: Record<TestVerdict, number> = countVerdicts(rows);
  const finishedCount: number = Object.values(counts).reduce((sum: number, count: number): number => sum + count, 0);
  const judgedCount: number = finishedCount - counts[TestVerdict.NONE];
  return {
    counts: counts,
    finishedCount: finishedCount,
    passPercent: judgedCount === 0 ? null : Math.round((counts[TestVerdict.PASSED] / judgedCount) * 100),
    running: rows.filter((row: TestRow): boolean => row.run.status !== "completed"),
    lastFinished: rows.find((row: TestRow): boolean => row.run.status === "completed") ?? null,
  };
}
