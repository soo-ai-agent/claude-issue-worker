import { Progress, type StageState } from "@/features/dashboard/types/stage";
import type { WorkflowRun } from "@/types/github";
import { StatusTone } from "@/types/status-tone";

const TONE_BY_PROGRESS: Record<Progress, StatusTone> = {
  [Progress.Running]: StatusTone.Running,
  [Progress.Waiting]: StatusTone.Done,
  [Progress.NeedsPerson]: StatusTone.Waiting,
};

export function toneOfStage(state: StageState): StatusTone {
  return TONE_BY_PROGRESS[state.progress];
}

export interface RunStatus {
  readonly tone: StatusTone;
  readonly label: string;
  readonly isFinished: boolean;
}

/**
 * 실행의 상태를 화면에 보일 색과 글자로 바꿉니다.
 *
 * @param run - GitHub Actions 실행.
 * @returns 색, 글자, 끝났는지.
 */
export function statusOfRun(run: WorkflowRun): RunStatus {
  if (run.status !== "completed") {
    if (run.status === "in_progress") {
      return { tone: StatusTone.Running, label: "도는 중", isFinished: false };
    }
    return { tone: StatusTone.Waiting, label: "기다리는 중", isFinished: false };
  }
  if (run.conclusion === "success") {
    return { tone: StatusTone.Done, label: "성공", isFinished: true };
  }
  if (run.conclusion === "failure") {
    return { tone: StatusTone.Failed, label: "실패", isFinished: true };
  }
  if (run.conclusion === "cancelled") {
    return { tone: StatusTone.Done, label: "취소됨", isFinished: true };
  }
  return { tone: StatusTone.Done, label: "끝남", isFinished: true };
}
