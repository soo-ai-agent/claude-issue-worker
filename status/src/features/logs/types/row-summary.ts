import type { LogSummary } from "@/features/logs/types/log-summary";

export interface RowSummary extends LogSummary {
  readonly doneText: string;
}
