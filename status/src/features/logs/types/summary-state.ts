import type { LogSummary } from "@/features/logs/types/log-summary";

export type SummaryState = { status: "unread" } | { status: "pending" } | { status: "error" } | { status: "success"; summary: LogSummary };
