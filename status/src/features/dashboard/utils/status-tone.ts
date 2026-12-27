import { Stage, type StageState, Progress } from "@/features/dashboard/types";
import { StatusTone } from "@/types/shared";

const TONE_BY_PROGRESS: Record<Progress, StatusTone> = {
  [Progress.RUNNING]: StatusTone.RUNNING,
  [Progress.WAITING]: StatusTone.WAITING,
  [Progress.NEEDS_PERSON]: StatusTone.WAITING,
  [Progress.LIMITED]: StatusTone.WAITING,
};

export function getStageTone(state: StageState): StatusTone {
  if (state.stage === Stage.CLOSED) {
    return StatusTone.IDLE;
  }
  return TONE_BY_PROGRESS[state.progress];
}
