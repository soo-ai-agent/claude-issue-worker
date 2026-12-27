import type { StatusTone } from "@/types/status-tone";

export interface LogFact {
  label: string;
  value: string;
  tone: StatusTone;
}
