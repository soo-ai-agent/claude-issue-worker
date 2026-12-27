import type { CheckRun } from "@/types/github/check-run";
import type { RunStatus } from "@/utils/run-status";

export interface CheckRow {
  check: CheckRun;
  status: RunStatus;
}
