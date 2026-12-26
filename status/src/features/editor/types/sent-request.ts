import type { LineRange } from "@/utils/line-range";

export interface SentRequest {
  readonly path: string;
  readonly range: LineRange;
  readonly text: string;
  readonly createdAt: string;
  readonly url: string;
  readonly hasStartAfter: boolean;
}
