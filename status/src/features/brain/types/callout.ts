import type { CalloutTone } from "@/features/brain/types/callout-tone";

export interface Callout {
  // note, tip, warning 처럼 [! ] 안의 낱말을 소문자로 바꾼 것
  readonly type: string;
  readonly label: string;
  readonly tone: CalloutTone;
  // [!type] 뒤의 같은 줄 글. 없으면 빈 문자열
  readonly title: string;
}
