import type { CheckRun } from "@/types/github/check-run";
import type { RunStatus } from "@/utils/run-status";

/** 검사 표의 한 줄입니다. 검사와 그 상태 표시예요. */
export interface CheckRow {
  readonly check: CheckRun;
  readonly status: RunStatus;
}
