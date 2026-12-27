// 연 파일을 보는 방식. 주소의 view 에 적는 값이다
export enum CodeView {
  CODE = "code",
  DIFF = "diff",
  IMPACT = "impact",
}

// 줄을 마지막으로 고친 커밋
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
