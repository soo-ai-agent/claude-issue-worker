import type { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { FLOW_STAGES } from "@/features/dashboard/utils/stage";

export interface StageCount {
  readonly stage: Stage;
  readonly count: number;
}

/**
 * 주소에 적힌 단계 이름을 단계로 바꿉니다.
 *
 * @param name - 주소의 단계 이름. 예: "work".
 * @returns 흐름에 있는 단계. 없는 이름이면 null.
 */
export function flowStageOf(name: string | undefined): Stage | null {
  return FLOW_STAGES.find((stage: Stage): boolean => stage === name) ?? null;
}

/**
 * 흐름의 단계마다 지금 그 단계에 있는 이슈 수를 셉니다.
 *
 * @param cards - 보드의 카드.
 * @returns 흐름 순서대로의 단계와 이슈 수.
 */
export function stageCounts(cards: readonly IssueCard[]): StageCount[] {
  return FLOW_STAGES.map((stage: Stage): StageCount => ({
    stage: stage,
    count: cards.filter((card: IssueCard): boolean => card.state.stage === stage).length,
  }));
}
