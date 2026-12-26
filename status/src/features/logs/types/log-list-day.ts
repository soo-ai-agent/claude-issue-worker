import type { LogListItem } from "@/features/logs/types/log-list-item";
import type { LogFile } from "@/types/log-file";

export interface LogListDay {
  readonly label: string;
  readonly items: readonly LogListItem[];
  readonly unreadRowCount: number;
  readonly unreadFiles: readonly LogFile[];
}
