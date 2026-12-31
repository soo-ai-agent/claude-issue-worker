import type { SummaryState } from "@/features/logs/types/summary-state";
import type { LogFile } from "@/types/log-file";

export interface LogFileResult {
  file: LogFile;
  summaryState: SummaryState;
}
