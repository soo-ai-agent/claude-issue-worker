import type { TestRow } from "@/features/tests/types/test-row";
import type { TestVerdict } from "@/features/tests/types/test-verdict";

export interface TestsSummary {
  counts: Record<TestVerdict, number>;
  finishedCount: number;
  passPercent: number | null;
  running: TestRow[];
  lastFinished: TestRow | null;
}
