import type { LogListItem } from "@/features/logs/types/log-list-item";
import type { LogFile } from "@/types/log-file";

/** 날짜 제목 아래 묶인 줄들입니다. */
export interface LogListDay {
  readonly label: string;
  readonly items: readonly LogListItem[];
  // 시각·상태·대상을 모두 모르는 줄의 수와 그 로그. 한 줄로 접어 보여요
  readonly unreadRowCount: number;
  readonly unreadFiles: readonly LogFile[];
}
