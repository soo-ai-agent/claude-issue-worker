import { useState } from "react";

import { makeFilterCounts, countGateColumns } from "@/features/eval/utils/case-filter";
import { filterCases } from "@/features/eval/utils/compare";
import {
  type CaseDiff,
  CaseFilter,
  type MatrixColumn,
  type FilterCount,
} from "@/features/eval/types";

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
