import type { RelayCardView } from "@/features/dashboard/types/relay-card-view";

export interface RelayRoundView {
  round: number;
  cards: RelayCardView[];
}
