import type { WorkflowRun } from "@/types/github";
import { StatusTone } from "@/types/shared";

export interface RunStatus {
  tone: StatusTone;
  label: string;
  isFinished: boolean;
}

// GitHub 실행의 상태를 화면에 보일 색과 말로 바꾼다
export function getRunStatus(run: Pick<WorkflowRun, "status" | "conclusion">): RunStatus {
  if (run.status === "in_progress") {
    return { tone: StatusTone.RUNNING, label: "도는 중", isFinished: false };
  }
  if (run.status !== "completed") {
    return { tone: StatusTone.WAITING, label: "기다리는 중", isFinished: false };
  }
  if (run.conclusion === "success") {
    return { tone: StatusTone.OK, label: "성공", isFinished: true };
  }
  if (run.conclusion === "failure") {
    return { tone: StatusTone.FAILED, label: "실패", isFinished: true };
  }
  if (run.conclusion === "cancelled") {
    return { tone: StatusTone.DONE, label: "취소됨", isFinished: true };
  }
  return { tone: StatusTone.DONE, label: "끝남", isFinished: true };
}
