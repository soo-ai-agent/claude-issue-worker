import type { StatusTone } from "@/types/status-tone";

export interface LogFact {
  readonly label: string;
  readonly value: string;
  readonly tone: StatusTone;
}
