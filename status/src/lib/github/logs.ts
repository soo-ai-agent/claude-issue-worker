import { queryOptions, type Query } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS, STALE_MS } from "@/config/refresh-interval";
import { getOrNull } from "@/lib/api-error";
import { getWorkflowRuns } from "@/lib/github/run";
import { api } from "@/lib/api-client";
import { getRawText } from "@/lib/github/contents";
import { EngineWorkflow } from "@/config/engine";
import { readLogFiles, getRunKey } from "@/utils/log-file";
import type { CodeTree } from "@/types/code-tree";
import type { LogFile } from "@/types/log-file";
import type { LogList } from "@/types/log-list";
import type { WorkflowRun } from "@/types/github/workflow-run";

const LOGS_BRANCH: string = "claude-logs";

const logsQueryKeys = {
  list: ["logs"] as const,
  text: (path: string): readonly ["log-text", string] => ["log-text", path] as const,
  runs: ["log-runs"] as const,
};

const LOG_RUN_COUNT: number = 100;

export function getLogFilePath(file: Pick<LogFile, "role" | "runId" | "attempt">, extension: "log" | "jsonl"): string {
  return `logs/${file.role}/${getRunKey(file)}.${extension}`;
}

async function getLogFiles(): Promise<LogList> {
  const found: CodeTree | null = await getOrNull(api.get<CodeTree>(`/git/trees/${LOGS_BRANCH}?recursive=1`), [404, 409]);
  if (found === null) {
    return { files: [], isCut: false };
  }
  return { files: readLogFiles(found.tree), isCut: found.truncated };
}

function getLogText(path: string): Promise<string> {
  return getRawText(path, LOGS_BRANCH);
}

async function getLogRuns(): Promise<WorkflowRun[]> {
  const requests: Promise<WorkflowRun[]>[] = Object.values(EngineWorkflow).map((workflow: EngineWorkflow): Promise<WorkflowRun[]> => getWorkflowRuns(workflow, LOG_RUN_COUNT));
  const lists: WorkflowRun[][] = await Promise.all(requests);
  return lists.flat();
}

export function logFilesOptions() {
  return queryOptions({
    queryKey: logsQueryKeys.list,
    queryFn: getLogFiles,
    staleTime: STALE_MS.logs,
    refetchInterval: STALE_MS.logs,
  });
}

export function logTextOptions(path: string) {
  return queryOptions({
    queryKey: logsQueryKeys.text(path),
    queryFn: (): Promise<string> => getLogText(path),
    staleTime: Infinity,
  });
}

export function logRunsOptions() {
  return queryOptions({
    queryKey: logsQueryKeys.runs,
    queryFn: getLogRuns,
    staleTime: STALE_MS.logs,
    refetchInterval: (query: Query<WorkflowRun[], Error, WorkflowRun[], readonly ["log-runs"]>): number => {
      const runs: WorkflowRun[] = query.state.data ?? [];
      const isRunning: boolean = runs.some((run: WorkflowRun): boolean => run.status !== "completed");
      return isRunning ? RELOAD_INTERVAL_MS : STALE_MS.logs;
    },
  });
}
