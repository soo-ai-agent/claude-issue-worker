import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import { StatusTone } from "@/types/status-tone";

export const COVERAGE_BADGE: Record<ImpactCoverage, { tone: StatusTone; label: string }> = {
  [ImpactCoverage.COMPLETE]: { tone: StatusTone.OK, label: "빠진 것 없음" },
  [ImpactCoverage.TRUNCATED]: { tone: StatusTone.WAITING, label: "목록 잘림" },
  [ImpactCoverage.PARTIAL]: { tone: StatusTone.WAITING, label: "빠졌을 수 있음" },
};
