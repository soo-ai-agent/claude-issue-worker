import { useState } from "react";

import type { CaseDiff } from "@/features/eval/types/case-diff";
import { CaseFilter } from "@/features/eval/types/case-filter";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import type { FilterCount } from "@/features/eval/types/filter-count";
import { makeFilterCounts, countGateColumns } from "@/features/eval/utils/case-filter";
import { filterCases } from "@/features/eval/utils/compare";

export interface CaseMatrixView {
  filter: CaseFilter;
  filterCounts: FilterCount[];
  changeFilter: (filter: CaseFilter) => void;
  shownCases: CaseDiff[];
  gateCount: number;
  axisCount: number;
}

export function useCaseMatrix(diffs: CaseDiff[], columns: MatrixColumn[]): CaseMatrixView {
  const [filter, setFilter] = useState<CaseFilter>(CaseFilter.ALL);
  const gateCount = countGateColumns(columns);
  return {
    filter,
    filterCounts: makeFilterCounts(diffs),
    changeFilter: setFilter,
    shownCases: filterCases(diffs, filter),
    gateCount,
    axisCount: columns.length - gateCount,
  };
}
