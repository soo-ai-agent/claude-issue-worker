import type { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";

export interface FlowColumnView {
  readonly stage: Stage;
  readonly totalCount: number;
  readonly cards: readonly IssueCard[];
}
