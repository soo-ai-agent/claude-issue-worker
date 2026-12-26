import type { LogLine } from "@/features/logs/types/log-line";

export interface LogSection {
  readonly title: string;
  readonly lines: LogLine[];
}
