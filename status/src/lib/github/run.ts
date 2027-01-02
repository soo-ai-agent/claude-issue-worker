import type { EngineWorkflow } from "@/config/engine";
import { api } from "@/lib/api-client";
import { getOrNull } from "@/lib/api-error";
import { getRepository } from "@/lib/github/repository";
import type { WorkflowRun, Repository } from "@/types/github";

interface WorkflowRunResponse extends Omit<WorkflowRun, "conclusion"> {
  conclusion: string | null;
}

interface WorkflowRunList {
  workflow_runs: WorkflowRunResponse[];
}

function readWorkflowRun(response: WorkflowRunResponse): WorkflowRun {
  return { ...response, conclusion: response.conclusion ?? "" };
}

export async function findWorkflowRuns(workflow: EngineWorkflow, count: number): Promise<WorkflowRun[] | null> {
  const runsPath: string = `/actions/workflows/${workflow}/runs?per_page=${count}`;
  const list: WorkflowRunList | null = await getOrNull(api.getLive<WorkflowRunList>(runsPath), [404]);
  return list === null ? null : list.workflow_runs.map(readWorkflowRun);
}

export async function getWorkflowRuns(workflow: EngineWorkflow, count: number): Promise<WorkflowRun[]> {
  const runs: WorkflowRun[] | null = await findWorkflowRuns(workflow, count);
  return runs ?? [];
}

export async function startWorkflow(workflow: EngineWorkflow, inputs: Record<string, string>): Promise<void> {
  const repository: Repository = await getRepository();
  await api.postOnly(`/actions/workflows/${workflow}/dispatches`, {
    ref: repository.default_branch,
    inputs,
  });
}

export function rerunRun(runId: number): Promise<void> {
  return api.postOnly(`/actions/runs/${runId}/rerun`, {});
}

export function cancelRun(runId: number): Promise<void> {
  return api.postOnly(`/actions/runs/${runId}/cancel`, {});
}
