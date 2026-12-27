// 엔진이 claude-logs 브랜치에 올린 실행 로그를 읽는다
import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS, STALE_MS } from "@/config/refresh-interval";
import { getOrNull } from "@/lib/api-error";
import { fetchWorkflowRuns } from "@/lib/github/board";
import { api } from "@/lib/api-client";
import { fetchRawText } from "@/lib/github/contents";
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
  const files = Object.values(EngineWorkflow);
  const lists = await Promise.all(files.map((file) => fetchWorkflowRuns(file, LOG_RUN_COUNT)));
  return lists.flat();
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
    // 아직 도는 실행이 있으면 더 자주 다시 받는다
    refetchInterval: (query) => {
      const runs = query.state.data ?? [];
      const isRunning = runs.some((run) => run.status !== "completed");
      return isRunning ? RELOAD_INTERVAL_MS : STALE_MS.logs;
    },
  });
}
