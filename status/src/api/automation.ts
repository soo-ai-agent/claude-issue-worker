import { api } from "@/api/common/client";
import type { Repository, Workflow } from "@/types/github";

const DISPATCH_WORKFLOW_PATH: string = "/actions/workflows/claude-dispatch.yml";

export const automationQueryKeys = {
  dispatchWorkflow: ["dispatch-workflow"] as const,
};

export function fetchDispatchWorkflow(): Promise<Workflow> {
  return api.get<Workflow>(DISPATCH_WORKFLOW_PATH);
}

export function disableAutomation(): Promise<void> {
  return api.put(`${DISPATCH_WORKFLOW_PATH}/disable`);
}

/** 자동화를 켜고, 다음 이슈를 바로 집도록 claude-dispatch 를 한 번 띄웁니다. */
export async function enableAutomation(): Promise<void> {
  await api.put(`${DISPATCH_WORKFLOW_PATH}/enable`);
  const repository: Repository = await api.get<Repository>("");
  await api.trigger<{ ref: string }>(`${DISPATCH_WORKFLOW_PATH}/dispatches`, { ref: repository.default_branch });
}
