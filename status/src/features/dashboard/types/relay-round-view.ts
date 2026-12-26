import type { RelayCardView } from "@/features/dashboard/types/relay-card-view";

/** 한 회차의 역할 카드들입니다. */
export interface RelayRoundView {
  readonly round: number;
  readonly cards: readonly RelayCardView[];
}
