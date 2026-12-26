import type { Turn } from "@/types/turn";

export interface DraftTurnRow {
  readonly turn: Turn;
  readonly isStopped: boolean;
}
