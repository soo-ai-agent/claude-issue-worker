import type { LineRange } from "@/utils/line-range";

/** 이슈에 남긴 코드 수정 요청 하나입니다. 코멘트에서 읽은 글이라 화면에는 글로만 그려요. */
export interface SentRequest {
  readonly path: string;
  readonly range: LineRange;
  readonly text: string;
  readonly createdAt: string;
  readonly url: string;
  // 이 요청 뒤에 Claude 가 다시 시작했는지
  readonly hasStartAfter: boolean;
}
