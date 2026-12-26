import type { LineRange } from "@/utils/line-range";

export interface PickedLines {
  readonly sha: string;
  readonly filename: string;
  readonly range: LineRange;
}
