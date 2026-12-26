import { RoleKey } from "@/config/engine";
import type { LogFile } from "@/types/log-file";

const PATH_PATTERN: RegExp = /^logs\/([a-z]+)\/(\d+)-(\d+)\.(log|jsonl)$/;

export function isRoleKey(value: string): value is RoleKey {
  return (Object.values(RoleKey) as string[]).includes(value);
}

/** 실행 주소 조각 "<runId>-<attempt>" 입니다. */
export function runKeyOf(file: Pick<LogFile, "runId" | "attempt">): string {
  return `${file.runId}-${file.attempt}`;
}

/**
 * git 트리 항목을 실행 목록으로 바꿉니다. .log 가 없는 실행은 뺍니다.
 *
 * @param entries - GET /git/trees/claude-logs?recursive=1 의 tree.
 * @returns 실행 번호가 큰 것(최근)부터.
 */
export function logFilesOfTree(entries: readonly { path: string; type: string; size?: number }[]): LogFile[] {
  const byKey: Map<string, { role: RoleKey; runId: number; attempt: number; size: number | null; hasJsonl: boolean }> = new Map();
  for (const entry of entries) {
    const match: RegExpExecArray | null = entry.type === "blob" ? PATH_PATTERN.exec(entry.path) : null;
    if (match === null || !isRoleKey(match[1])) {
      continue;
    }
    const key: string = `${match[1]}/${match[2]}-${match[3]}`;
    const file = byKey.get(key) ?? { role: match[1], runId: Number(match[2]), attempt: Number(match[3]), size: null, hasJsonl: false };
    if (match[4] === "log") {
      file.size = entry.size ?? 0;
    } else {
      file.hasJsonl = true;
    }
    byKey.set(key, file);
  }
  return [...byKey.values()]
    .filter((file) => file.size !== null)
    .map((file): LogFile => ({ role: file.role, runId: file.runId, attempt: file.attempt, hasJsonl: file.hasJsonl, size: file.size ?? 0 }))
    .sort((left: LogFile, right: LogFile) => right.runId - left.runId || right.attempt - left.attempt);
}
