import type { WorkflowRun } from "@/types/github";

export enum TestVerdict {
  PASSED = "PASSED",
  FAILED = "FAILED",
  BLOCKED = "BLOCKED",
  NONE = "NONE",
}

export interface FailedTest {
  name: string;
  why: string;
}

export interface TestRow {
  run: WorkflowRun;
  pr: number | null;
  verdict: TestVerdict;
  failedTests: FailedTest[];
  unmetCriteria: FailedTest[];
}
