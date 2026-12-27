import { countVerdicts } from "@/features/tests/utils/tests";
import { type TestsSummary, type TestRow, TestVerdict } from "@/features/tests/types";

export function makeTestsSummary(rows: TestRow[]): TestsSummary {
  const counts = countVerdicts(rows);
  const finishedCount = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const judgedCount = finishedCount - counts[TestVerdict.NONE];
  return {
    counts,
    finishedCount,
    passPercent:
      judgedCount === 0 ? null : Math.round((counts[TestVerdict.PASSED] / judgedCount) * 100),
    running: rows.filter((row) => row.run.status !== "completed"),
    lastFinished: rows.find((row) => row.run.status === "completed") ?? null,
  };
}
