import type { Comment } from "@/types/github/comment";
import type { TestVerdict } from "@/features/tests/types/test-verdict";
import type { WorkflowRun } from "@/types/github/workflow-run";

export interface TestRow {
  run: WorkflowRun;
  pr: number | null;
  comment: Comment | undefined;
  verdict: TestVerdict;
}
