import type { RoleKey } from "@/config/engine";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { LogRunState } from "@/features/logs/types/log-run-state";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { LogFile } from "@/types/log-file";

export interface LogRow {
  readonly key: string;
  readonly runId: number;
  readonly role: RoleKey;
  readonly files: readonly LogFile[];
  readonly run: WorkflowRun | null;
  readonly isLatestAttempt: boolean;
  readonly isPeriodic: boolean;
  readonly started: string | null;
  readonly state: LogRunState | null;
  readonly target: LogRowTarget | null;
  readonly issue: number | null;
}
