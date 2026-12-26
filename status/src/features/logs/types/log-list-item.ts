import type { LogFileResult } from "@/features/logs/types/log-file-result";
import type { LogRow } from "@/features/logs/types/log-row";

/** 목록 한 줄에 그릴 값입니다. */
export interface LogListItem {
  readonly row: LogRow;
  // 기반 이슈의 제목. 이슈를 모르거나 보드에 없으면 null
  readonly issueTitle: string | null;
  // 이 줄의 이슈(없으면 대상)의 로그만 보는 주소 "?…". 대상을 모르면 null
  readonly filterSearch: string | null;
  // 주기 점검 줄이 다룬 이슈 번호. 다른 줄은 비어 있어요
  readonly periodicIssues: readonly number[];
  // 로그마다 한 일. 로그가 없는 실행이면 비어 있어요
  readonly results: readonly LogFileResult[];
  // 다시 돌리거나 취소할 수 있는 줄인지. 일꾼·테스터·리뷰어 실행의 마지막 시도 줄만이에요
  readonly canChangeRun: boolean;
}
