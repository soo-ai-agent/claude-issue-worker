import { ImpactCoverage } from "@/features/impact/types";
import { StatusTone } from "@/types/shared";

export const COVERAGE_BADGE: Record<ImpactCoverage, { tone: StatusTone; label: string }> = {
  [ImpactCoverage.COMPLETE]: { tone: StatusTone.OK, label: "빠진 것 없음" },
  [ImpactCoverage.TRUNCATED]: { tone: StatusTone.WAITING, label: "목록 잘림" },
  [ImpactCoverage.PARTIAL]: { tone: StatusTone.WAITING, label: "빠졌을 수 있음" },
};
