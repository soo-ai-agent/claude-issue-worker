import type { LogFact } from "@/features/logs/types/log-fact";

export interface LogSummary {
  readonly facts: LogFact[];
  readonly handoff: string;
  readonly fromLog: boolean;
}
