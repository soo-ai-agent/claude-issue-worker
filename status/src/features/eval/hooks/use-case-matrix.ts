import { useState } from "react";

import type { CaseDiff } from "@/features/eval/types/case-diff";
import { CaseFilter } from "@/features/eval/types/case-filter";
import type { MatrixColumn } from "@/features/eval/types/matrix-column";
import type { FilterCount } from "@/features/eval/types/filter-count";
import { filterCountsOf, gateCountOf } from "@/features/eval/utils/case-filter";
import { filterCases } from "@/features/eval/utils/compare";

export interface CaseMatrixView {
  // 고른 거르기와 거르기 단추들
  readonly filter: CaseFilter;
  readonly filters: readonly FilterCount[];
  readonly changeFilter: (filter: CaseFilter) => void;
  // 거르기에 맞는 사례
  readonly shown: readonly CaseDiff[];
  // 채점기 열과 평가 항목 열의 수
  readonly gateCount: number;
  readonly axisCount: number;
}

/** 사례 × 채점기 표의 거르기와, 거른 사례입니다. */
export function useCaseMatrix(diffs: readonly CaseDiff[], columns: readonly MatrixColumn[]): CaseMatrixView {
  const [filter, setFilter] = useState<CaseFilter>(CaseFilter.ALL);
  const gateCount: number = gateCountOf(columns);
  return {
    filter: filter,
    filters: filterCountsOf(diffs),
    changeFilter: setFilter,
    shown: filterCases(diffs, filter),
    gateCount: gateCount,
    axisCount: columns.length - gateCount,
  };
}
