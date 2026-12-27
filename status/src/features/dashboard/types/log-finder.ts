import type { LogFile } from "@/types/log-file";

export interface LogFinder {
  getLatestLogByRun: (files: LogFile[]) => Map<number, LogFile>;
  findRunIdInText: (text: string | null) => number | null;
}
