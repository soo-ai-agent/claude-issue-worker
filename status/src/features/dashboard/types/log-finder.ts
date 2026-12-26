import type { LogFile } from "@/types/log-file";

export interface LogFinder {
  readonly getLatestLogByRun: (files: readonly LogFile[]) => Map<number, LogFile>;
  readonly findRunIdInText: (text: string | null) => number | null;
}
