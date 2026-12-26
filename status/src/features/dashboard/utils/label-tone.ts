import { EngineLabel } from "@/config/engine";
import { StatusTone } from "@/types/status-tone";

export const TONE_BY_LABEL: Record<EngineLabel, StatusTone> = {
  [EngineLabel.CLAUDE]: StatusTone.IDLE,
  [EngineLabel.SENT]: StatusTone.IDLE,
  [EngineLabel.WORKING]: StatusTone.IDLE,
  [EngineLabel.LIMIT]: StatusTone.WAITING,
  [EngineLabel.TESTING]: StatusTone.IDLE,
  [EngineLabel.REVIEWING]: StatusTone.IDLE,
  [EngineLabel.FIXING]: StatusTone.WAITING,
  [EngineLabel.CI]: StatusTone.IDLE,
  [EngineLabel.PASSED]: StatusTone.OK,
  [EngineLabel.HALTED]: StatusTone.FAILED,
};
