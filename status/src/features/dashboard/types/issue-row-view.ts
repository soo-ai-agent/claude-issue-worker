import type { IssueRowAction } from "@/features/dashboard/types/issue-row-action";
import type { IssueCard } from "@/features/dashboard/types/issue-card";

export interface IssueRowView {
  card: IssueCard;
  sentence: string | null;
  firstAction: IssueRowAction | null;
}
