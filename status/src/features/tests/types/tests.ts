import type { Comment, WorkflowRun } from "@/types/github";

/** 테스터의 판정입니다. 엔진의 final_verdict 와 같은 낱말이에요. */
export enum TestVerdict {
  PASSED = "PASSED",
  FAILED = "FAILED",
  BLOCKED = "BLOCKED",
  // 판정 없이 끝났거나 아직 결과 코멘트가 없다
  NONE = "NONE",
}

/** 테스터가 PR 마다 기록 브랜치의 tests/pr-번호/result.json 에 덮어 올리는 마지막 결과입니다. */
export interface TestResult {
  readonly run: number | null;
  readonly pr: number;
  readonly verdict: string;
  readonly exitCode: number;
  readonly command: string;
  readonly at: string;
  // captures/ 아래의 상대 경로
  readonly captures: readonly string[];
}

/** 테스트 실행 하나와 그 실행이 남긴 결과 코멘트입니다. */
export interface TestRow {
  readonly run: WorkflowRun;
  readonly pr: number | null;
  readonly comment: Comment | undefined;
  readonly verdict: TestVerdict;
}
