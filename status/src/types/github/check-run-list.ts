import type { CheckRun } from "@/types/github/check-run";

export interface CheckRunList {
  readonly check_runs: readonly CheckRun[];
}
