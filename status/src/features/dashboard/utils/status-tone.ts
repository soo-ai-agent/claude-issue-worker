import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { Progress } from "@/features/dashboard/types/progress";
import { StatusTone } from "@/types/status-tone";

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
