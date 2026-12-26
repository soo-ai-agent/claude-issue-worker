import type { LogFile } from "@/types/log-file";

export interface LogList {
  readonly files: LogFile[];
  readonly isCut: boolean;
}
