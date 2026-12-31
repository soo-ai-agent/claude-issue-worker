import type { WorkflowRun } from "@/types/github/workflow-run";

export interface RunChange {
  run: WorkflowRun;
  roleName: string;
  kind: "rerun" | "cancel";
}
