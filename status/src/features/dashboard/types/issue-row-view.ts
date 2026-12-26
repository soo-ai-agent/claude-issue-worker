import type { IssueRowAction } from "@/features/dashboard/types/issue-row-action";
import type { IssueCard } from "@/features/dashboard/types/issue-card";

export interface IssueRowView {
  readonly card: IssueCard;
  readonly sentence: string | null;
  readonly firstAction: IssueRowAction | null;
}
