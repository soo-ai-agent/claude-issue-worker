import type { CommitStatus } from "@/features/dashboard/types/commit-status";

export interface CombinedStatus {
  statuses: CommitStatus[];
}
