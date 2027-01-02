export enum CodeView {
  CODE = "code",
  DIFF = "diff",
  IMPACT = "impact",
}

export interface LineChange {
  sha: string;
  title: string;
  committedAt: string;
  author: string;
  url: string;
}

export interface LineHistoryRange {
  startLine: number;
  endLine: number;
  change: LineChange;
}

export type LineHistoryView =
  | { status: "unavailable" }
  | { status: "off" }
  | { status: "pending" }
  | { status: "error"; error: Error; onRetry: () => void }
  | { status: "success"; ranges: LineHistoryRange[] };
