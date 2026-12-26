import type { RelayCard } from "@/features/dashboard/utils/relay";
import type { LogFile } from "@/types/log-file";

export interface RelayCardView {
  readonly card: RelayCard;
  readonly log: LogFile | null;
}
