import type { ChecklistSource } from "@/features/dashboard/types/checklist-source";

export interface IssueChecklist {
  readonly source: ChecklistSource;
  readonly items: readonly string[];
}
