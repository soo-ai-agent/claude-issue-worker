import type { CaseFilter } from "@/features/eval/types/case-filter";

export interface FilterCount {
  filter: CaseFilter;
  label: string;
  count: number;
}
