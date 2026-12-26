import type { RowSummary } from "@/features/logs/types/row-summary";
import type { LogFile } from "@/types/log-file";

export interface LogFileResult {
  readonly file: LogFile;
  readonly isSummaryTarget: boolean;
  readonly summary: RowSummary | null | undefined;
}
