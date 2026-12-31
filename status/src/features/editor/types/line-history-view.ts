import type { LineHistoryRange } from "@/features/editor/types/line-history-range";

export interface LineHistoryView {
  isOn: boolean;
  onToggle: () => void;
  original: string;
  ranges: LineHistoryRange[] | undefined;
  error: Error | null;
  onRetry: () => void;
}
