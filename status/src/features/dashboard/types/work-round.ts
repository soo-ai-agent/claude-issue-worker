import type { WorkTask } from "@/features/dashboard/types/work-task";
import type { Commit } from "@/types/github/commit";

export interface WorkRound {
  round: number;
  tasks: WorkTask[];
  otherCommits: Commit[];
}
