import type { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";

/** 단계별 흐름 보드의 열 하나가 그릴 값입니다. */
export interface FlowColumnView {
  readonly stage: Stage;
  // 이 단계에 있는 이슈의 전체 수
  readonly count: number;
  // 열에 그릴 이슈. 닫힘 열은 최근 것만 담는다
  readonly cards: readonly IssueCard[];
}
