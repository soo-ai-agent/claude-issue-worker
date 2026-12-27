import type { TaskState } from "@/features/dashboard/types/task-state";
import type { Commit } from "@/types/github/commit";

export interface WorkTask {
  number: number;
  text: string;
  state: TaskState;
  commits: Commit[];
}
