import { api } from "@/lib/api-client";

export function rerunRun(runId: number) {
  return api.trigger(`/actions/runs/${runId}/rerun`, {});
}

export function cancelRun(runId: number) {
  return api.trigger(`/actions/runs/${runId}/cancel`, {});
}
