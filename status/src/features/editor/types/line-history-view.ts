import type { LineHistoryRange } from "@/features/editor/types/line-history-range";

/** 「줄마다 고친 때 보기」에 쓰는 값입니다. */
export interface LineHistoryView {
  readonly isOn: boolean;
  readonly onToggle: () => void;
  // 올라가 있는 글(줄 끝은 \n). 편집 칸의 글과 견주어 아직 올리지 않은 줄을 가린다
  readonly original: string;
  // 줄 구간마다 고친 커밋. 꺼져 있거나 읽는 중이면 undefined
  readonly ranges: readonly LineHistoryRange[] | undefined;
  // 읽지 못했으면 그 오류
  readonly error: Error | null;
  readonly onRetry: () => void;
}
