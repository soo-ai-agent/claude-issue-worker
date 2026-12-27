import type { LogRow } from "@/features/logs/types/log-row";

export interface LogDay {
  label: string;
  rows: LogRow[];
}
