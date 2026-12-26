import type { TurnCommit } from "@/types/turn-commit";
import type { TurnState } from "@/types/turn-state";

/** 사람이 한 번 보내고 Claude 가 한 번 답한 차례입니다. 작업 공간 역할이 기록 브랜치에 씁니다. */
export interface Turn {
  readonly run: number;
  readonly at: string;
  readonly prompt: string;
  readonly state: TurnState;
  readonly reply: string;
  readonly activity: string;
  readonly commits: readonly TurnCommit[];
}
