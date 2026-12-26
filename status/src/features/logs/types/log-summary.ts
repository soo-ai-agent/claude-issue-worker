import type { LogFact } from "@/features/logs/types/log-fact";

export interface LogSummary {
  readonly facts: LogFact[];
  // 다음에 누구에게 넘겼는지 한 줄. 목록 화면의 「결과」 칸에도 써요
  readonly handoff: string;
  // handoff 가 로그 마지막 줄 그대로면 참. GitHub 에서 읽은 데이터라 데이터 색으로 그려요
  readonly fromLog: boolean;
}
