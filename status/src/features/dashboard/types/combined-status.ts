import type { CommitStatus } from "@/features/dashboard/types/commit-status";

/** 커밋 하나의 상태를 모은 GitHub 응답입니다. */
export interface CombinedStatus {
  readonly statuses: readonly CommitStatus[];
}
