import type { IssueRowAction } from "@/features/dashboard/types/issue-row-action";
import type { IssueCard } from "@/features/dashboard/types/issue-card";

/** 이슈 목록의 한 줄이 그릴 값입니다. */
export interface IssueRowView {
  readonly card: IssueCard;
  // 지금 하는 일. 닫힌 이슈는 단계 배지와 같은 말이 되므로 null
  readonly sentence: string | null;
  // 사람이 먼저 할 일로 가는 링크. 없으면 null
  readonly firstAction: IssueRowAction | null;
}
