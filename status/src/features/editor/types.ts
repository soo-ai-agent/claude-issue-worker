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

export interface LineHistoryView {
  isOn: boolean;
  onToggle: () => void;
  original: string;
  ranges: LineHistoryRange[] | undefined;
  error: Error | null;
  onRetry: () => void;
}
