import type { LogRow } from "@/features/logs/types/log-row";

export interface LogDay {
  readonly label: string;
  readonly rows: readonly LogRow[];
}
