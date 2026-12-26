import type { WorkTask } from "@/features/dashboard/types/work-task";
import type { Commit } from "@/types/github/commit";

export interface WorkRound {
  readonly round: number;
  readonly tasks: readonly WorkTask[];
  readonly otherCommits: readonly Commit[];
}
