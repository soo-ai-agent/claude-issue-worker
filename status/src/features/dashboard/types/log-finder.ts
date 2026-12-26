import type { LogFile } from "@/types/log-file";

/**
 * 로그 기능(logs)의 계산 두 가지입니다. 이슈 화면이 props 로 넘겨 받아요. 기능끼리는 import 하지 않기 때문이에요.
 */
export interface LogFinder {
  // 실행마다 가장 최근 로그를 실행 id 로 찾게 묶는다
  readonly latestLogByRun: (files: readonly LogFile[]) => Map<number, LogFile>;
  // 코멘트 본문의 실행 표시나 실행 주소에서 실행 id 를 읽는다
  readonly runIdOf: (text: string | null) => number | null;
}
