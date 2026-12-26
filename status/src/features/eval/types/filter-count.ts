import type { CaseFilter } from "@/features/eval/types/case-filter";

export interface FilterCount {
  readonly filter: CaseFilter;
  readonly label: string;
  readonly count: number;
}
