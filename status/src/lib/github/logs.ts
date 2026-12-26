import { type Query, queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS, STALE_MS } from "@/config/refresh-interval";
import { ApiError } from "@/lib/api-error";
import { fetchWorkflowRuns } from "@/lib/github/board";
import { api } from "@/lib/api-client";
import { contentsPath } from "@/lib/github/contents";
import { EngineWorkflow } from "@/config/engine";
import type { LogFile } from "@/types/log-file";
import type { LogList } from "@/types/log-list";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { logFilesOfTree, runKeyOf } from "@/utils/log-file";

/** 엔진이 역할마다 실행 로그를 올리는 브랜치입니다. */
const LOGS_BRANCH: string = "claude-logs";

const logsQueryKeys = {
  list: ["logs"] as const,
  text: (path: string): readonly ["log-text", string] => ["log-text", path] as const,
  runs: ["log-runs"] as const,
};

// 착수는 몇 분마다 돌아 100개면 반나절쯤이에요. 그보다 오래된 로그는 머리말을 읽은 것만 시각이 보여요
const LOG_RUN_COUNT: number = 100;

export function logPathOf(file: Pick<LogFile, "role" | "runId" | "attempt">, extension: "log" | "jsonl"): string {
  return `logs/${file.role}/${runKeyOf(file)}.${extension}`;
}

/**
 * 로그 브랜치 전체를 한 번에 읽습니다. 브랜치가 없으면 빈 목록입니다.
 * 요청 함수는 오류를 잡지 않는 것이 규칙이지만, 로그 브랜치가 아직 없는 저장소(404, 409)는 실패가 아니라 「로그 없음」이라 여기서만 빈 목록으로 바꿔요.
 */
async function fetchLogFiles(): Promise<LogList> {
  try {
    // ponytail: 트리가 GitHub 한도(10만 항목, 7MB)를 넘으면 잘려 온다. 엔진 쪽 보관 정리가 생기기 전까지는 안내만 띄운다
    const tree: { tree: { path: string; type: string; size?: number }[]; truncated?: boolean } = await api.get(`/git/trees/${LOGS_BRANCH}?recursive=1`);
    return { files: logFilesOfTree(tree.tree), truncated: tree.truncated === true };
  } catch (error) {
    // 브랜치가 없으면 404, 저장소가 비었으면 409
    if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
      return { files: [], truncated: false };
    }
    throw error;
  }
}

/** 로그 파일 원문입니다. 1MB 가 넘을 수 있어 원문(raw)으로 받습니다. */
function fetchLogText(path: string): Promise<string> {
  return api.getText(contentsPath(path, LOGS_BRANCH), "application/vnd.github.raw");
}

/** 로그를 남기는 워크플로마다 최근 실행을 읽어요. 로그 목록이 실행 id 로 시각·상태·대상을 찾아요. */
async function fetchLogRuns(): Promise<WorkflowRun[]> {
  return (await Promise.all(Object.values(EngineWorkflow).map((file: EngineWorkflow): Promise<readonly WorkflowRun[]> => fetchWorkflowRuns(file, LOG_RUN_COUNT)))).flat();
}

/** 로그 목록 조회의 옵션입니다. 로그는 실행이 끝날 때만 늘어나므로 1분마다면 충분해요. 로그·이슈 화면이 이 한 요청을 같이 써요. */
export function logFilesOptions() {
  return queryOptions({ queryKey: logsQueryKeys.list, queryFn: fetchLogFiles, staleTime: STALE_MS.logs, refetchInterval: STALE_MS.logs });
}

/** 로그 원문 조회의 옵션입니다. 올라간 로그는 바뀌지 않으니 한 번만 읽어요. 목록의 요약과 보기 화면이 같은 캐시를 써요. */
export function logTextOptions(path: string) {
  return queryOptions({ queryKey: logsQueryKeys.text(path), queryFn: (): Promise<string> => fetchLogText(path), staleTime: Infinity });
}

/**
 * 로그를 남기는 워크플로의 최근 실행 조회의 옵션입니다. 로그 목록과 같은 주기로 읽어요.
 * 도는 실행이 있으면 보드처럼 자주 읽어, 로그 목록에서 실행이 끝나는 것을 바로 봐요.
 */
export function logRunsOptions() {
  return queryOptions({
    queryKey: logsQueryKeys.runs,
    queryFn: fetchLogRuns,
    staleTime: STALE_MS.logs,
    refetchInterval: (query: Query<WorkflowRun[], Error, WorkflowRun[], typeof logsQueryKeys.runs>): number =>
      (query.state.data ?? []).some((run: WorkflowRun): boolean => run.status !== "completed") ? RELOAD_INTERVAL_MS : STALE_MS.logs,
  });
}
