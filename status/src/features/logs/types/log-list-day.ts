import type { LogListItem } from "@/features/logs/types/log-list-item";
import type { LogFile } from "@/types/log-file";

export interface LogListDay {
  label: string;
  items: LogListItem[];
  unreadRowCount: number;
  unreadFiles: LogFile[];
}
