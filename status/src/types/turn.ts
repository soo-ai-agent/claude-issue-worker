import type { TurnCommit } from "@/types/turn-commit";
import type { TurnState } from "@/types/turn-state";

export interface Turn {
  readonly run: number;
  readonly at: string;
  readonly prompt: string;
  readonly state: TurnState;
  readonly reply: string;
  readonly activity: string;
  readonly commits: readonly TurnCommit[];
}
