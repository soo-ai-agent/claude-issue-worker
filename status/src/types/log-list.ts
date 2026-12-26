import type { LogFile } from "@/types/log-file";

/** 로그 브랜치 트리를 읽은 결과입니다. truncated 면 GitHub 이 트리를 잘라 줘서 일부가 빠졌어요. */
export interface LogList {
  readonly files: LogFile[];
  readonly truncated: boolean;
}
