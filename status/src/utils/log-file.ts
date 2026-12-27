import { RoleKey } from "@/config/engine";
import type { LogFile, TreeEntry } from "@/types/shared";

// 예: logs/work/100-1.log 는 일꾼의 100번 실행, 첫 번째 시도다
const LOG_PATH = /^logs\/([a-z]+)\/(\d+)-(\d+)\.log$/;

function isRoleKey(value: string): value is RoleKey {
  return (Object.values(RoleKey) as string[]).includes(value);
}

export function getRunKey(file: Pick<LogFile, "runId" | "attempt">): string {
  return `${file.runId}-${file.attempt}`;
}

function readLogFile(path: string, bytes: number, allPaths: Set<string>): LogFile | null {
  const match = LOG_PATH.exec(path);
  if (match === null || !isRoleKey(match[1])) {
    return null;
  }
  return {
    role: match[1],
    runId: Number(match[2]),
    attempt: Number(match[3]),
    hasJsonl: allPaths.has(path.replace(".log", ".jsonl")),
    logBytes: bytes,
  };
}

// claude-logs 브랜치의 파일 목록에서 실행 로그만 골라 최근 것부터 놓는다
export function readLogFiles(entries: TreeEntry[]): LogFile[] {
  const files = entries.filter((entry) => entry.type === "blob");
  const paths = new Set(files.map((file) => file.path));
  const logs = files.map((file) => readLogFile(file.path, file.size ?? 0, paths));
  return logs.filter((log) => log !== null).sort(compareNewestFirst);
}

function compareNewestFirst(left: LogFile, right: LogFile): number {
  if (left.runId !== right.runId) {
    return right.runId - left.runId;
  }
  return right.attempt - left.attempt;
}
