import type { RequestFocus } from "@/features/editor/types/request-focus";
import type { IssueDetail } from "@/types/issue-detail";
import type { LineRange } from "@/utils/line-range";

/** Claude 에게 코드 수정을 요청하는 칸을 그리는 쪽(화면)에 넘기는 값입니다. */
export interface CodeRequestSlot {
  readonly detail: IssueDetail;
  readonly path: string;
  readonly range: LineRange;
  // 줄 번호를 센 기준. 커밋의 짧은 번호이거나 "기본 브랜치"
  readonly base: string;
  // 고른 코드. 줄마다 하나
  readonly lines: readonly string[];
  readonly text: string;
  readonly onTextChange: (text: string) => void;
  readonly focus: RequestFocus;
  // 범위를 위나 아래로 한 줄 넓힌다. 더 넓힐 줄이 없으면 null
  readonly onGrowUp: (() => void) | null;
  readonly onGrowDown: (() => void) | null;
  readonly onClose: () => void;
}
