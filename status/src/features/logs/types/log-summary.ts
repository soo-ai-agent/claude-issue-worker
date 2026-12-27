import type { LogFact } from "@/features/logs/types/log-fact";

export interface LogSummary {
  facts: LogFact[];
  handoff: string;
  fromLog: boolean;
}
