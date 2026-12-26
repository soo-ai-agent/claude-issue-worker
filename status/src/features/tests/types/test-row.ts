import type { Comment } from "@/types/github/comment";
import type { TestVerdict } from "@/features/tests/types/test-verdict";
import type { WorkflowRun } from "@/types/github/workflow-run";

export interface TestRow {
  readonly run: WorkflowRun;
  readonly pr: number | null;
  readonly comment: Comment | undefined;
  readonly verdict: TestVerdict;
}
