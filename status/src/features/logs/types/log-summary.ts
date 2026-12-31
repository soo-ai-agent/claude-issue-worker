import type { LogFact } from "@/features/logs/types/log-fact";

export interface LogSummary {
  doneText: string;
  handoff: string;
  isLastLogLine: boolean;
  facts: LogFact[];
}
