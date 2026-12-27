import type { WorkflowRun } from "@/types/github";

// 테스터의 결론
export enum TestVerdict {
  PASSED = "PASSED",
  FAILED = "FAILED",
  BLOCKED = "BLOCKED",
  NONE = "NONE",
}

// 테스터 실행 하나와 그 결과
export interface TestRow {
  run: WorkflowRun;
  pr: number | null;
  verdict: TestVerdict;
}
