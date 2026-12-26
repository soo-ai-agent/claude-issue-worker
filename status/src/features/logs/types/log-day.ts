import type { LogRow } from "@/features/logs/types/log-row";

/** 날짜 제목 아래 묶인 줄들입니다. */
export interface LogDay {
  // "오늘", "어제", "12월 19일". 시각을 모르면 "날짜 모름"
  readonly label: string;
  readonly rows: readonly LogRow[];
}
