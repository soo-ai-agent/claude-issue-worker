import type { Comment } from "@/types/github/comment";
import type { TestVerdict } from "@/features/tests/types/test-verdict";
import type { WorkflowRun } from "@/types/github/workflow-run";

/** 테스트 실행 하나와 그 실행이 남긴 결과 코멘트입니다. */
export interface TestRow {
  readonly run: WorkflowRun;
  readonly pr: number | null;
  readonly comment: Comment | undefined;
  readonly verdict: TestVerdict;
}
