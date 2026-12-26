import type { IssueCard } from "@/features/dashboard/types/issue-card";
import type { PersonGuideOfDetail } from "@/features/dashboard/utils/person";

/** 사람이 할 일 한 건입니다. 이슈 카드와 그 이슈의 무슨 일 / 왜 / 할 일이에요. */
export interface PersonTodoItem {
  readonly card: IssueCard;
  readonly person: PersonGuideOfDetail;
}
