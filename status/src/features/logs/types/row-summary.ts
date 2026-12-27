import type { LogSummary } from "@/features/logs/types/log-summary";

export interface RowSummary extends LogSummary {
  doneText: string;
}

export type RowSummaryState =
  | { status: "unread" }
  | { status: "pending" }
  | { status: "error" }
  | { status: "success"; summary: RowSummary };
