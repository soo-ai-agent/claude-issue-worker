import type { Workflow } from "@/types/github/workflow";

export interface WorkflowList {
  readonly workflows: readonly Workflow[];
}
