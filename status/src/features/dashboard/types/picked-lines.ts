import type { LineRange } from "@/utils/line-range";

export interface PickedLines {
  sha: string;
  filename: string;
  range: LineRange;
}
