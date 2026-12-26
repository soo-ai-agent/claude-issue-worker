import type { RowSummaryState } from "@/features/logs/types/row-summary";
import type { LogFile } from "@/types/log-file";

export interface LogFileResult {
  readonly file: LogFile;
  readonly summaryState: RowSummaryState;
}
