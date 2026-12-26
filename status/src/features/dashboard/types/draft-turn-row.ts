import type { Turn } from "@/types/turn";

/** 초안 대화의 차례 하나와, 그 차례가 「하는 중」으로 남은 채 실행이 끝났는지입니다. */
export interface DraftTurnRow {
  readonly turn: Turn;
  readonly isStopped: boolean;
}
