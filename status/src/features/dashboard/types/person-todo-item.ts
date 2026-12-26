import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";

export interface PersonTodoItem {
  readonly card: IssueCard;
  readonly person: PersonGuideWithReason;
}
