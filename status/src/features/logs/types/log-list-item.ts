import type { LogFileResult } from "@/features/logs/types/log-file-result";
import type { LogRow } from "@/features/logs/types/log-row";

export interface LogListItem {
  readonly row: LogRow;
  readonly issueTitle: string | null;
  readonly filterSearch: string | null;
  readonly periodicIssues: readonly number[];
  readonly results: readonly LogFileResult[];
  readonly canChangeRun: boolean;
}
