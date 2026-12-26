import type { LineChange } from "@/features/editor/types/line-change";

/** 같은 커밋이 마지막으로 고친, 이어진 줄들입니다. 줄 번호는 1부터 세고 끝 줄을 포함해요. */
export interface LineHistoryRange {
  readonly startLine: number;
  readonly endLine: number;
  readonly change: LineChange;
}
