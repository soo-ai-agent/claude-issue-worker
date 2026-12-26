import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { PersonGuideOfDetail } from "@/features/dashboard/utils/person";

export interface PersonTodoItem {
  readonly card: IssueCard;
  readonly person: PersonGuideOfDetail;
}
