import { ApiError } from "@/api/common/api-error";
import { api } from "@/api/common/client";
import { contentsPath } from "@/api/contents";
import type { LogFile, LogList } from "@/features/logs/types/logs";
import { logFilesOfTree, runKeyOf } from "@/features/logs/utils/logs";

/** 엔진이 역할마다 실행 로그를 올리는 브랜치입니다. */
export const LOGS_BRANCH: string = "claude-logs";

export const logsQueryKeys = {
  list: ["logs"] as const,
  text: (path: string) => ["log-text", path] as const,
};

export function logPathOf(file: Pick<LogFile, "role" | "runId" | "attempt">, extension: "log" | "jsonl"): string {
  return `logs/${file.role}/${runKeyOf(file)}.${extension}`;
}

/** 로그 브랜치 전체를 한 번에 읽습니다. 브랜치가 없으면 빈 목록입니다. */
export async function fetchLogFiles(): Promise<LogList> {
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
export function fetchLogText(path: string): Promise<string> {
  return api.getText(contentsPath(path, LOGS_BRANCH), "application/vnd.github.raw");
}
