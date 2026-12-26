import { useState } from "react";

import type { CaseDiff } from "@/features/eval/types/case-diff";
import { CaseFilter } from "@/features/eval/types/case-filter";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import type { FilterCount } from "@/features/eval/types/filter-count";
import { makeFilterCounts, countGateColumns } from "@/features/eval/utils/case-filter";
import { filterCases } from "@/features/eval/utils/compare";

export interface CaseMatrixView {
  readonly filter: CaseFilter;
  readonly filterCounts: readonly FilterCount[];
  readonly changeFilter: (filter: CaseFilter) => void;
  readonly shownCases: readonly CaseDiff[];
  readonly gateCount: number;
  readonly axisCount: number;
}

export function useCaseMatrix(diffs: readonly CaseDiff[], columns: readonly MatrixColumn[]): CaseMatrixView {
  const [filter, setFilter] = useState<CaseFilter>(CaseFilter.ALL);
  const gateCount: number = countGateColumns(columns);
  return {
    filter: filter,
    filterCounts: makeFilterCounts(diffs),
    changeFilter: setFilter,
    shownCases: filterCases(diffs, filter),
    gateCount: gateCount,
    axisCount: columns.length - gateCount,
  };
}
