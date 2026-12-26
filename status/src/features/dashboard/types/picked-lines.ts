import type { LineRange } from "@/utils/line-range";

/** 커밋 화면에서 고른 줄입니다. 커밋 번호와 함께 들고 있어, 다른 커밋으로 넘어가면 저절로 풀려요. */
export interface PickedLines {
  readonly sha: string;
  readonly filename: string;
  readonly range: LineRange;
}
