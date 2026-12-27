import type { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";

export interface FlowColumnView {
  stage: Stage;
  totalCount: number;
  cards: IssueCard[];
}
