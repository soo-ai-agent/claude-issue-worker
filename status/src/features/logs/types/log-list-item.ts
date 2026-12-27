import type { LogFileResult } from "@/features/logs/types/log-file-result";
import type { LogRow } from "@/features/logs/types/log-row";

export interface LogListItem {
  row: LogRow;
  issueTitle: string | null;
  filterSearch: string | null;
  periodicIssues: number[];
  results: LogFileResult[];
  canChangeRun: boolean;
}
