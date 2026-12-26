import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { api } from "@/lib/api-client";
import type { Repository } from "@/types/github/repository";
import type { Workflow } from "@/types/github/workflow";

const automationQueryKeys = {
  dispatchWorkflow: ["dispatch-workflow"] as const,
};

function fetchDispatchWorkflow(): Promise<Workflow> {
  return api.get<Workflow>("/actions/workflows/claude-dispatch.yml");
}

/** 착수 워크플로(자동화가 켜졌는지) 조회의 옵션입니다. */
export function dispatchWorkflowOptions() {
  return queryOptions({
    queryKey: automationQueryKeys.dispatchWorkflow,
    queryFn: fetchDispatchWorkflow,
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

export function disableAutomation(): Promise<void> {
  return api.put("/actions/workflows/claude-dispatch.yml/disable");
}

/** 자동화를 켜고, 다음 이슈를 바로 집도록 claude-dispatch 를 한 번 띄웁니다. */
export async function enableAutomation(): Promise<void> {
  await api.put("/actions/workflows/claude-dispatch.yml/enable");
  const repository: Repository = await api.get<Repository>("");
  await api.trigger<{ ref: string }>("/actions/workflows/claude-dispatch.yml/dispatches", { ref: repository.default_branch });
}
