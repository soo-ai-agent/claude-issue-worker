import type { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { FLOW_STAGES } from "@/features/dashboard/utils/stage";

export interface StageCount {
  readonly stage: Stage;
  readonly count: number;
}

export function findFlowStage(name: string | undefined): Stage | null {
  return FLOW_STAGES.find((stage: Stage): boolean => stage === name) ?? null;
}

export function countIssuesByStage(cards: readonly IssueCard[]): StageCount[] {
  return FLOW_STAGES.map((stage: Stage): StageCount => ({
    stage: stage,
    count: cards.filter((card: IssueCard): boolean => card.state.stage === stage).length,
  }));
}
