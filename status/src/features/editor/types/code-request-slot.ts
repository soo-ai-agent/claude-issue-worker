import type { RequestFocus } from "@/features/editor/types/request-focus";
import type { IssueDetail } from "@/types/issue-detail";
import type { LineRange } from "@/utils/line-range";

export interface CodeRequestSlot {
  detail: IssueDetail;
  path: string;
  range: LineRange;
  codeVersion: string;
  lines: string[];
  text: string;
  onTextChange: (text: string) => void;
  focus: RequestFocus;
  onGrowUp: (() => void) | null;
  onGrowDown: (() => void) | null;
  onClose: () => void;
}
