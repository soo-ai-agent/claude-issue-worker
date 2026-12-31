import { Progress, Stage, type StageState } from "@/features/dashboard/types";
import { StatusTone } from "@/types/shared";

export function getStageTone(state: StageState): StatusTone {
  if (state.stage === Stage.CLOSED) {
    return StatusTone.IDLE;
  }
  if (state.progress === Progress.RUNNING) {
    return StatusTone.RUNNING;
  }
  return StatusTone.WAITING;
}
