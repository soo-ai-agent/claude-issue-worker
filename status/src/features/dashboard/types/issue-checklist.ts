import type { ChecklistSource } from "@/features/dashboard/types/checklist-source";

/** 이슈의 완료 기준과 그것을 읽은 곳입니다. */
export interface IssueChecklist {
  readonly source: ChecklistSource;
  readonly items: readonly string[];
}
