import type { TestsSummary } from "@/features/tests/types/tests-summary";
import type { TestRow } from "@/features/tests/types/test-row";
import { TestVerdict } from "@/features/tests/types/test-verdict";
import { countVerdicts } from "@/features/tests/utils/tests";

export function makeTestsSummary(rows: readonly TestRow[]): TestsSummary {
  const counts = countVerdicts(rows);
  const finishedCount = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const judgedCount = finishedCount - counts[TestVerdict.NONE];
  return {
    counts: counts,
    finishedCount: finishedCount,
    passPercent: judgedCount === 0 ? null : Math.round((counts[TestVerdict.PASSED] / judgedCount) * 100),
    running: rows.filter((row) => row.run.status !== "completed"),
    lastFinished: rows.find((row) => row.run.status === "completed") ?? null,
  };
}
