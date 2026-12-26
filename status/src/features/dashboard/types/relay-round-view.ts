import type { RelayCardView } from "@/features/dashboard/types/relay-card-view";

export interface RelayRoundView {
  readonly round: number;
  readonly cards: readonly RelayCardView[];
}
