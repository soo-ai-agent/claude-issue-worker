import type { WorkflowRun } from "@/types/github";

// 테스터의 결론
export enum TestVerdict {
  PASSED = "PASSED",
  FAILED = "FAILED",
  BLOCKED = "BLOCKED",
  NONE = "NONE",
}

// 통과하지 못한 테스트 하나
export interface FailedTest {
  name: string;
  // 기대한 것과 실제로 나온 것. 테스터가 적지 않았으면 빈 글이다
  why: string;
}

// 테스터 실행 하나와 그 결과
export interface TestRow {
  run: WorkflowRun;
  pr: number | null;
  verdict: TestVerdict;
  failedTests: FailedTest[];
  // 통과하지 못한 완료 기준. 테스트 이름을 적지 않은 옛 보고에서 이름 대신 보여 준다
  unmetCriteria: FailedTest[];
}
