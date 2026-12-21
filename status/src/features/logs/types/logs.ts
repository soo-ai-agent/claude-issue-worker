import type { RoleKey } from "@/config/engine";

/** claude-logs 브랜치의 실행 하나입니다. .log 는 늘 있고 .jsonl 은 Claude 를 부른 역할만 있어요. */
export interface LogFile {
  readonly role: RoleKey;
  readonly runId: number;
  readonly attempt: number;
  readonly hasJsonl: boolean;
  // .log 의 바이트 수
  readonly size: number;
}

/** 로그 브랜치 트리를 읽은 결과입니다. truncated 면 GitHub 이 트리를 잘라 줘서 일부가 빠졌어요. */
export interface LogList {
  readonly files: LogFile[];
  readonly truncated: boolean;
}

/** .log 첫 줄의 머리말입니다. */
export interface LogHeader {
  readonly role: string;
  readonly runId: number;
  readonly attempt: number;
  // "issue#5", "pr#10". 대상이 없으면 null
  readonly target: string | null;
  // success, failure, cancelled
  readonly status: string;
  readonly started: string;
  readonly finished: string;
}

export interface LogLine {
  // 1부터. 머리말 줄은 세지 않아요
  readonly number: number;
  readonly text: string;
  readonly isError: boolean;
}

export interface LogTarget {
  readonly kind: "issue" | "pr";
  readonly number: number;
}
