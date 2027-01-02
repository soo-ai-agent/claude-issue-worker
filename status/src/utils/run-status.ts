import type { WorkflowRun } from "@/types/github";
import { StatusTone } from "@/types/shared";

export interface RunStatus {
  tone: StatusTone;
  label: string;
  isFinished: boolean;
}

const FINISHED_STATUS: Partial<Record<string, RunStatus>> = {
  success: { tone: StatusTone.OK, label: "성공", isFinished: true },
  failure: { tone: StatusTone.FAILED, label: "실패", isFinished: true },
  cancelled: { tone: StatusTone.DONE, label: "취소됨", isFinished: true },
};

export function getRunStatus(run: Pick<WorkflowRun, "status" | "conclusion">): RunStatus {
  if (run.status === "in_progress") {
    return { tone: StatusTone.RUNNING, label: "도는 중", isFinished: false };
  }
  if (run.status !== "completed") {
    return { tone: StatusTone.WAITING, label: "기다리는 중", isFinished: false };
  }
  return FINISHED_STATUS[run.conclusion] ?? { tone: StatusTone.DONE, label: "끝남", isFinished: true };
}
