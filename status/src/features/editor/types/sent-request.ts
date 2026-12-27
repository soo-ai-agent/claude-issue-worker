import type { LineRange } from "@/utils/line-range";

export interface SentRequest {
  path: string;
  range: LineRange;
  text: string;
  createdAt: string;
  url: string;
  hasStartAfter: boolean;
}
