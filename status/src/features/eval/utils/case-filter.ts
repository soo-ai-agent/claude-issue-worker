import type { CaseDiff } from "@/features/eval/types/case-diff";
import { CaseFilter } from "@/features/eval/types/case-filter";
import { ColumnKind } from "@/features/eval/types/column-kind";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import type { FilterCount } from "@/features/eval/types/filter-count";
import type { Hotspot } from "@/features/eval/types/hotspot";
import { filterCases, regressionHotspots } from "@/features/eval/utils/compare";

const FILTER_LABELS: readonly (readonly [CaseFilter, string])[] = [
  [CaseFilter.ALL, "전체"],
  [CaseFilter.REGRESSED, "회귀"],
  [CaseFilter.IMPROVED, "개선"],
  [CaseFilter.FAILED, "실패"],
];

// 회귀가 몰린 곳을 몇 개까지 보일지
const HOTSPOT_LIMIT: number = 3;

/** 거르기 단추마다 그 거르기에 맞는 사례 수입니다. */
export function filterCountsOf(diffs: readonly CaseDiff[]): FilterCount[] {
  return FILTER_LABELS.map(([filter, label]: readonly [CaseFilter, string]): FilterCount => ({ filter: filter, label: label, count: filterCases(diffs, filter).length }));
}

/** 채점기 열의 수입니다. 표 머리의 묶음 칸 폭에 써요. */
export function gateCountOf(columns: readonly MatrixColumn[]): number {
  return columns.filter((column: MatrixColumn): boolean => column.kind === ColumnKind.GATE).length;
}

/** 회귀가 가장 많이 몰린 열 몇 개입니다. */
export function topHotspotsOf(diffs: readonly CaseDiff[]): Hotspot[] {
  return regressionHotspots(diffs).slice(0, HOTSPOT_LIMIT);
}
