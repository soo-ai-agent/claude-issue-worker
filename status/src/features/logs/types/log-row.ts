import type { RoleKey } from "@/config/engine";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { LogRunState } from "@/features/logs/types/log-run-state";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { LogFile } from "@/types/log-file";

export interface LogRow {
  key: string;
  runId: number;
  role: RoleKey;
  files: LogFile[];
  run: WorkflowRun | null;
  isLatestAttempt: boolean;
  isPeriodic: boolean;
  started: string | null;
  state: LogRunState | null;
  target: LogRowTarget | null;
  issue: number | null;
}
