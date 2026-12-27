import type { TurnCommit } from "@/types/turn-commit";
import type { TurnState } from "@/types/turn-state";

export interface Turn {
  run: number;
  at: string;
  prompt: string;
  state: TurnState;
  reply: string;
  activity: string;
  commits: TurnCommit[];
}
