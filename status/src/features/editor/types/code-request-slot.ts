import type { RequestFocus } from "@/features/editor/types/request-focus";
import type { IssueDetail } from "@/types/issue-detail";
import type { LineRange } from "@/utils/line-range";

export interface CodeRequestSlot {
  readonly detail: IssueDetail;
  readonly path: string;
  readonly range: LineRange;
  readonly codeVersion: string;
  readonly lines: readonly string[];
  readonly text: string;
  readonly onTextChange: (text: string) => void;
  readonly focus: RequestFocus;
  readonly onGrowUp: (() => void) | null;
  readonly onGrowDown: (() => void) | null;
  readonly onClose: () => void;
}
