import { api } from "@/lib/api-client";

export function rerunRun(runId: number): Promise<void> {
  return api.trigger<Record<string, never>>(`/actions/runs/${runId}/rerun`, {});
}

export function cancelRun(runId: number): Promise<void> {
  return api.trigger<Record<string, never>>(`/actions/runs/${runId}/cancel`, {});
}
