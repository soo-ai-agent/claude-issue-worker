import type { WorkflowRun } from "@/types/github/workflow-run";

export interface RunChange {
  readonly run: WorkflowRun;
  readonly who: string;
  readonly kind: "rerun" | "cancel";
}
