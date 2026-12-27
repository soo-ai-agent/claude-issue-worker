import type { ChecklistSource } from "@/features/dashboard/types/checklist-source";

export interface IssueChecklist {
  source: ChecklistSource;
  items: string[];
}
