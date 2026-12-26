import type { RowSummary } from "@/features/logs/types/row-summary";
import type { LogFile } from "@/types/log-file";

/** 로그 파일 하나의 「한 일」 칸입니다. */
export interface LogFileResult {
  readonly file: LogFile;
  // 요약을 읽었거나 읽는 중인 로그인지예요. 한 번에 몇 개만 읽어서 오래된 로그는 아니에요
  readonly isSummaryTarget: boolean;
  // undefined 면 읽는 중, null 이면 못 읽었어요
  readonly summary: RowSummary | null | undefined;
}
