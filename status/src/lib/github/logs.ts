import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS, STALE_MS } from "@/config/refresh-interval";
import { getOrNull } from "@/lib/api-error";
import { fetchWorkflowRuns } from "@/lib/github/board";
import { api } from "@/lib/api-client";
import { fetchRawText } from "@/lib/github/contents";
import { EngineWorkflow } from "@/config/engine";
import type { CodeTree } from "@/types/code-tree";
import type { LogFile } from "@/types/log-file";
import type { LogList } from "@/types/log-list";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { readLogFiles, getRunKey } from "@/utils/log-file";

const LOGS_BRANCH = "claude-logs";

const logsQueryKeys = {
  list: ["logs"] as const,
  text: (path: string): ["log-text", string] => ["log-text", path] as const,
  runs: ["log-runs"] as const,
};

const LOG_RUN_COUNT = 100;

export function getLogFilePath(
  file: Pick<LogFile, "role" | "runId" | "attempt">,
  extension: "log" | "jsonl",
): string {
  return `logs/${file.role}/${getRunKey(file)}.${extension}`;
}

async function fetchLogFiles(): Promise<LogList> {
  const found = await getOrNull(
    api.get<CodeTree>(`/git/trees/${LOGS_BRANCH}?recursive=1`),
    [404, 409],
  );
  if (found === null) {
    return { files: [], isCut: false };
  }
  return { files: readLogFiles(found.tree), isCut: found.truncated };
}

function fetchLogText(path: string): Promise<string> {
  return fetchRawText(path, LOGS_BRANCH);
}

async function fetchLogRuns(): Promise<WorkflowRun[]> {
  const requests = Object.values(EngineWorkflow).map((file) =>
    fetchWorkflowRuns(file, LOG_RUN_COUNT),
  );
  return (await Promise.all(requests)).flat();
}

export function logFilesOptions() {
  return queryOptions({
    queryKey: logsQueryKeys.list,
    queryFn: fetchLogFiles,
    staleTime: STALE_MS.logs,
    refetchInterval: STALE_MS.logs,
  });
}

export function logTextOptions(path: string) {
  return queryOptions({
    queryKey: logsQueryKeys.text(path),
    queryFn: () => fetchLogText(path),
    staleTime: Infinity,
  });
}

export function logRunsOptions() {
  return queryOptions({
    queryKey: logsQueryKeys.runs,
    queryFn: fetchLogRuns,
    staleTime: STALE_MS.logs,
    refetchInterval: (query) =>
      (query.state.data ?? []).some((run) => run.status !== "completed")
        ? RELOAD_INTERVAL_MS
        : STALE_MS.logs,
  });
}
