import type { LineChange } from "@/features/editor/types/line-change";

export interface LineHistoryRange {
  readonly startLine: number;
  readonly endLine: number;
  readonly change: LineChange;
}
