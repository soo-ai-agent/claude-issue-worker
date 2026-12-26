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
