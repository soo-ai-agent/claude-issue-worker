import { filterCases, getRegressionHotspots } from "@/features/eval/utils/compare";
import {
  type CaseDiff,
  CaseFilter,
  ColumnKind,
  type MatrixColumn,
  type FilterCount,
  type Hotspot,
} from "@/features/eval/types";

const FILTER_LABELS: [CaseFilter, string][] = [
  [CaseFilter.ALL, "전체"],
  [CaseFilter.REGRESSED, "회귀"],
  [CaseFilter.IMPROVED, "개선"],
  [CaseFilter.FAILED, "실패"],
];

const HOTSPOT_LIMIT = 3;

export function makeFilterCounts(diffs: CaseDiff[]): FilterCount[] {
  return FILTER_LABELS.map(([filter, label]): FilterCount => ({
    filter,
    label,
    count: filterCases(diffs, filter).length,
  }));
}

export function countGateColumns(columns: MatrixColumn[]): number {
  return columns.filter((column) => column.kind === ColumnKind.GATE).length;
}

export function getTopHotspots(diffs: CaseDiff[]): Hotspot[] {
  return getRegressionHotspots(diffs).slice(0, HOTSPOT_LIMIT);
}
