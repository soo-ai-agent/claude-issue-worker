import type { LogSummary } from "@/features/logs/types/log-summary";

/** 로그 목록 한 줄에 쓰는 요약입니다. */
export interface RowSummary extends LogSummary {
  // 이 실행에서 한 일 한 문장. 모르면 빈 글
  readonly did: string;
}
