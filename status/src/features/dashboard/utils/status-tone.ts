import { Progress, Stage, type StageState } from "@/features/dashboard/types/stage";
import type { WorkflowRun } from "@/types/github";
import { StatusTone } from "@/types/status-tone";

// 초록은 도는 중이나 통과, 노랑은 기다림이나 사람 확인, 회색은 끝남이나 닫힘
const TONE_BY_PROGRESS: Record<Progress, StatusTone> = {
  [Progress.RUNNING]: StatusTone.RUNNING,
  [Progress.WAITING]: StatusTone.WAITING,
  [Progress.NEEDS_PERSON]: StatusTone.WAITING,
  [Progress.LIMITED]: StatusTone.WAITING,
};

export function toneOfStage(state: StageState): StatusTone {
  if (state.stage === Stage.CLOSED) {
    return StatusTone.DONE;
  }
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
 * @param run - GitHub Actions 실행이나 커밋의 검사.
 * @returns 색, 글자, 끝났는지.
 */
export function statusOfRun(run: Pick<WorkflowRun, "status" | "conclusion">): RunStatus {
  if (run.status !== "completed") {
    if (run.status === "in_progress") {
      return { tone: StatusTone.RUNNING, label: "도는 중", isFinished: false };
    }
    return { tone: StatusTone.WAITING, label: "기다리는 중", isFinished: false };
  }
  if (run.conclusion === "success") {
    return { tone: StatusTone.RUNNING, label: "성공", isFinished: true };
  }
  if (run.conclusion === "failure") {
    return { tone: StatusTone.FAILED, label: "실패", isFinished: true };
  }
  if (run.conclusion === "cancelled") {
    return { tone: StatusTone.DONE, label: "취소됨", isFinished: true };
  }
  return { tone: StatusTone.DONE, label: "끝남", isFinished: true };
}
