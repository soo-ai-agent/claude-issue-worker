import type { LogSummary } from "@/features/logs/types/log-summary";

export interface RowSummary extends LogSummary {
  readonly doneText: string;
}

export type RowSummaryState =
  | { readonly status: "unread" }
  | { readonly status: "pending" }
  | { readonly status: "error" }
  | { readonly status: "success"; readonly summary: RowSummary };
