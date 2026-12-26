import type { TaskState } from "@/features/dashboard/types/task-state";
import type { Commit } from "@/types/github/commit";

export interface WorkTask {
  readonly number: number;
  readonly text: string;
  readonly state: TaskState;
  readonly commits: readonly Commit[];
}
