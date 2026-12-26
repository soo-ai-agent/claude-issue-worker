import type { CaseDiff } from "@/features/eval/types/case-diff";
import { CaseFilter } from "@/features/eval/types/case-filter";
import { ColumnKind } from "@/features/eval/types/column-kind";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import type { FilterCount } from "@/features/eval/types/filter-count";
import type { Hotspot } from "@/features/eval/types/hotspot";
import { filterCases, getRegressionHotspots } from "@/features/eval/utils/compare";

const FILTER_LABELS: readonly (readonly [CaseFilter, string])[] = [
  [CaseFilter.ALL, "전체"],
  [CaseFilter.REGRESSED, "회귀"],
  [CaseFilter.IMPROVED, "개선"],
  [CaseFilter.FAILED, "실패"],
];

const HOTSPOT_LIMIT: number = 3;

export function makeFilterCounts(diffs: readonly CaseDiff[]): FilterCount[] {
  return FILTER_LABELS.map(([filter, label]: readonly [CaseFilter, string]): FilterCount => ({ filter: filter, label: label, count: filterCases(diffs, filter).length }));
}

export function countGateColumns(columns: readonly MatrixColumn[]): number {
  return columns.filter((column: MatrixColumn): boolean => column.kind === ColumnKind.GATE).length;
}

export function getTopHotspots(diffs: readonly CaseDiff[]): Hotspot[] {
  return getRegressionHotspots(diffs).slice(0, HOTSPOT_LIMIT);
}
