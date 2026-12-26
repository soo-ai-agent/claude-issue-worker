import type { LogFile } from "@/types/log-file";

export interface LogFinder {
  readonly latestLogByRun: (files: readonly LogFile[]) => Map<number, LogFile>;
  readonly runIdOf: (text: string | null) => number | null;
}
