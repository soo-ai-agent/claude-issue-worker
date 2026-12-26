import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { Progress } from "@/features/dashboard/types/progress";
import { StatusTone } from "@/types/status-tone";

// 초록 깜빡임은 도는 중, 노랑은 기다림이나 사람 확인, 회색은 끝남이나 닫힘
const TONE_BY_PROGRESS: Record<Progress, StatusTone> = {
  [Progress.RUNNING]: StatusTone.RUNNING,
  [Progress.WAITING]: StatusTone.WAITING,
  [Progress.NEEDS_PERSON]: StatusTone.WAITING,
  [Progress.LIMITED]: StatusTone.WAITING,
};

export function toneOfStage(state: StageState): StatusTone {
  if (state.stage === Stage.CLOSED) {
    return StatusTone.IDLE;
  }
  return TONE_BY_PROGRESS[state.progress];
}
