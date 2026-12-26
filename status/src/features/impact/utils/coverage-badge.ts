import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import { StatusTone } from "@/types/status-tone";

export interface CoverageBadge {
  readonly tone: StatusTone;
  readonly label: string;
}

export const COVERAGE_BADGE: Record<ImpactCoverage, CoverageBadge> = {
  [ImpactCoverage.COMPLETE]: { tone: StatusTone.OK, label: "빠진 것 없음" },
  [ImpactCoverage.TRUNCATED]: { tone: StatusTone.WAITING, label: "목록 잘림" },
  [ImpactCoverage.PARTIAL]: { tone: StatusTone.WAITING, label: "빠졌을 수 있음" },
};
