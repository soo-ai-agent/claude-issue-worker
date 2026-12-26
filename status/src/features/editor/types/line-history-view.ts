import type { LineHistoryRange } from "@/features/editor/types/line-history-range";

export interface LineHistoryView {
  readonly isOn: boolean;
  readonly onToggle: () => void;
  readonly original: string;
  readonly ranges: readonly LineHistoryRange[] | undefined;
  readonly error: Error | null;
  readonly onRetry: () => void;
}
