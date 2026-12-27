import type { LogListDay } from "@/features/logs/types/log-list-day";

export interface LogListResult {
  status: "success";
  hasNoLogs: boolean;
  isNoLogsCompact: boolean;
  hasTable: boolean;
  isTruncated: boolean;
  rowCount: number;
  runningCount: number;
  failedCount: number;
  days: LogListDay[];
  unreadCount: number;
}

export type LogListBody = { status: "pending" } | LogListResult;
