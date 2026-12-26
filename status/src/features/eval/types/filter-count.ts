import type { CaseFilter } from "@/features/eval/types/case-filter";

/** 사례 거르기 단추 하나와 그 거르기에 맞는 사례 수입니다. */
export interface FilterCount {
  readonly filter: CaseFilter;
  readonly label: string;
  readonly count: number;
}
