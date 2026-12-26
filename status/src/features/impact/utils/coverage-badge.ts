import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import { StatusTone } from "@/types/status-tone";

/** 영향 범위가 얼마나 믿을 만한지 알리는 배지의 색과 글입니다. */
export interface CoverageBadge {
  readonly tone: StatusTone;
  readonly label: string;
}

// 엔진이 프롬프트에 찍는 낱말(shared/impact.js 의 COVERAGE_LABEL)과 같다
export const COVERAGE_BADGE: Record<ImpactCoverage, CoverageBadge> = {
  [ImpactCoverage.COMPLETE]: { tone: StatusTone.OK, label: "빠진 것 없음" },
  [ImpactCoverage.TRUNCATED]: { tone: StatusTone.WAITING, label: "목록 잘림" },
  [ImpactCoverage.PARTIAL]: { tone: StatusTone.WAITING, label: "빠졌을 수 있음" },
};
