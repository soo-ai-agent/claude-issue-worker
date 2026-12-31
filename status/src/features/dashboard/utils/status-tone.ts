import { Progress } from "@/features/dashboard/types/progress";
import { Stage } from "@/features/dashboard/types/stage";
import type { StageState } from "@/features/dashboard/types/stage-state";
import { StatusTone } from "@/types/status-tone";

export function getStageTone(state: StageState): StatusTone {
  if (state.stage === Stage.CLOSED) {
    return StatusTone.IDLE;
  }
  if (state.progress === Progress.RUNNING) {
    return StatusTone.RUNNING;
  }
  return StatusTone.WAITING;
}
