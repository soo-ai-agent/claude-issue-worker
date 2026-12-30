import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { api } from "@/lib/api-client";
import type { Repository, Workflow } from "@/types/github";

const DISPATCH_WORKFLOW_PATH = "/actions/workflows/claude-dispatch.yml";

export function dispatchWorkflowOptions() {
  return queryOptions({
    queryKey: ["dispatch-workflow"],
    queryFn: () => api.get<Workflow>(DISPATCH_WORKFLOW_PATH),
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

export function disableAutomation() {
  return api.put(`${DISPATCH_WORKFLOW_PATH}/disable`);
}

// 켜고 나서 10분을 기다리지 않게 바로 한 번 돌린다
export async function enableAutomation() {
  await api.put(`${DISPATCH_WORKFLOW_PATH}/enable`);
  const repository = await api.get<Repository>("");
  await api.postOnly(`${DISPATCH_WORKFLOW_PATH}/dispatches`, { ref: repository.default_branch });
}
