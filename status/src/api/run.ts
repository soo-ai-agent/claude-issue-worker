import { api } from "@/api/common/client";

const RUNS_PATH: string = "/actions/runs";

export function rerunRun(runId: number): Promise<void> {
  return api.trigger<Record<string, never>>(`${RUNS_PATH}/${runId}/rerun`, {});
}

export function cancelRun(runId: number): Promise<void> {
  return api.trigger<Record<string, never>>(`${RUNS_PATH}/${runId}/cancel`, {});
}
