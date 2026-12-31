import type { FailedTest } from "@/features/tests/types/failed-test";
import type { TestVerdict } from "@/features/tests/types/test-verdict";
import type { WorkflowRun } from "@/types/github/workflow-run";

export interface TestRow {
  run: WorkflowRun;
  pr: number | null;
  verdict: TestVerdict;
  failedTests: FailedTest[];
  unmetCriteria: FailedTest[];
}
