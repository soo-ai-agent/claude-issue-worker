import type { RelayCard } from "@/features/dashboard/utils/relay";
import type { LogFile } from "@/types/log-file";

/** 역할 카드 하나와 그 실행의 로그입니다. 로그를 찾지 못했으면 null 이에요. */
export interface RelayCardView {
  readonly card: RelayCard;
  readonly log: LogFile | null;
}
