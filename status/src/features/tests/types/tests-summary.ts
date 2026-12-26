import type { TestRow } from "@/features/tests/types/test-row";
import type { TestVerdict } from "@/features/tests/types/test-verdict";

export interface TestsSummary {
  readonly counts: Record<TestVerdict, number>;
  readonly finishedCount: number;
  readonly passPercent: number | null;
  readonly running: readonly TestRow[];
  readonly lastFinished: TestRow | null;
}
