import type { LogLine } from "@/features/logs/types/log-line";

export interface LogSection {
  title: string;
  lines: LogLine[];
}
