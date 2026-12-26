import type { StatusTone } from "@/types/status-tone";

/** 로그에서 읽은 사실 하나입니다. 예: { label: "커밋", value: "2개", tone: OK } */
export interface LogFact {
  readonly label: string;
  readonly value: string;
  readonly tone: StatusTone;
}
