import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS, STALE_MS } from "@/config/refresh-interval";
import { getOrNull } from "@/lib/api-error";
import { getWorkflowRuns } from "@/lib/github/run";
import { api } from "@/lib/api-client";
import { getRawText } from "@/lib/github/contents";
import { EngineWorkflow } from "@/config/engine";
import { readLogFiles, getRunKey } from "@/utils/log-file";
import type { CodeTree, LogFile, LogList } from "@/types/shared";
import type { WorkflowRun } from "@/types/github";

const LOGS_BRANCH = "claude-logs";

const logsQueryKeys = {
  list: ["logs"] as const,
  text: (path: string) => ["log-text", path] as const,
  runs: ["log-runs"] as const,
};

const LOG_RUN_COUNT = 100;

export function getLogFilePath(
  file: Pick<LogFile, "role" | "runId" | "attempt">,
  extension: "log" | "jsonl",
): string {
  return `logs/${file.role}/${getRunKey(file)}.${extension}`;
}

async function getLogFiles(): Promise<LogList> {
  const found = await getOrNull(
    api.get<CodeTree>(`/git/trees/${LOGS_BRANCH}?recursive=1`),
    [404, 409],
  );
  if (found === null) {
    return { files: [], isCut: false };
  }
  return { files: readLogFiles(found.tree), isCut: found.truncated };
}

function getLogText(path: string): Promise<string> {
  return getRawText(path, LOGS_BRANCH);
}

async function getLogRuns(): Promise<WorkflowRun[]> {
  const requests = Object.values(EngineWorkflow).map((workflow) =>
    getWorkflowRuns(workflow, LOG_RUN_COUNT),
  );
  const lists = await Promise.all(requests);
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
    queryFn: () => getLogText(path),
    staleTime: Infinity,
  });
}

export function logRunsOptions() {
  return queryOptions({
    queryKey: logsQueryKeys.runs,
    queryFn: getLogRuns,
    staleTime: STALE_MS.logs,
    refetchInterval: (query) => {
      const runs = query.state.data ?? [];
      const isRunning = runs.some((run) => run.status !== "completed");
      return isRunning ? RELOAD_INTERVAL_MS : STALE_MS.logs;
    },
  });
}
