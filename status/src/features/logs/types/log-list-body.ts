import type { LogListDay } from "@/features/logs/types/log-list-day";

export interface LogListResult {
  readonly status: "success";
  readonly hasNoLogs: boolean;
  readonly isNoLogsCompact: boolean;
  readonly hasTable: boolean;
  readonly isTruncated: boolean;
  readonly rowCount: number;
  readonly runningCount: number;
  readonly failedCount: number;
  readonly days: readonly LogListDay[];
  readonly unreadCount: number;
}

export type LogListBody = { readonly status: "pending" } | LogListResult;
