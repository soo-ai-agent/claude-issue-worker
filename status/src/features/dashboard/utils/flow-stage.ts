import type { Stage } from "@/features/dashboard/types/stage";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { FLOW_STAGES } from "@/features/dashboard/utils/stage";

export interface StageCount {
  stage: Stage;
  count: number;
}

export function findFlowStage(name: string | undefined): Stage | null {
  return FLOW_STAGES.find((stage) => stage === name) ?? null;
}

export function countIssuesByStage(cards: IssueCard[]): StageCount[] {
  return FLOW_STAGES.map((stage): StageCount => ({
    stage,
    count: cards.filter((card) => card.state.stage === stage).length,
  }));
}
