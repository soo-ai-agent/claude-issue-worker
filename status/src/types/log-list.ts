import type { LogFile } from "@/types/log-file";

export interface LogList {
  files: LogFile[];
  isCut: boolean;
}
