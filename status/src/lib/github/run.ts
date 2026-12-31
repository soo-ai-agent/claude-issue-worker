import type { EngineWorkflow } from "@/config/engine";
import { api } from "@/lib/api-client";
import { getOrNull } from "@/lib/api-error";
import { getRepository } from "@/lib/github/repository";
import type { WorkflowRun, WorkflowRunList } from "@/types/github";

export async function findWorkflowRuns(
  workflow: EngineWorkflow,
  count: number,
): Promise<WorkflowRun[] | null> {
  const runsPath = `/actions/workflows/${workflow}/runs?per_page=${count}`;
  const list = await getOrNull(api.getLive<WorkflowRunList>(runsPath), [404]);
  return list === null ? null : list.workflow_runs;
}

export async function getWorkflowRuns(
  workflow: EngineWorkflow,
  count: number,
): Promise<WorkflowRun[]> {
  const runs = await findWorkflowRuns(workflow, count);
  return runs ?? [];
}

export async function startWorkflow(workflow: EngineWorkflow, inputs: Record<string, string>) {
  const repository = await getRepository();
  await api.postOnly(`/actions/workflows/${workflow}/dispatches`, {
    ref: repository.default_branch,
    inputs,
  });
}

export function rerunRun(runId: number) {
  return api.postOnly(`/actions/runs/${runId}/rerun`, {});
}

export function cancelRun(runId: number) {
  return api.postOnly(`/actions/runs/${runId}/cancel`, {});
}
