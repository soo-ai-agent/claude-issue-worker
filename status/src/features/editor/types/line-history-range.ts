import type { LineChange } from "@/features/editor/types/line-change";

export interface LineHistoryRange {
  startLine: number;
  endLine: number;
  change: LineChange;
}
