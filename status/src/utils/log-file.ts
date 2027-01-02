import { RoleKey } from "@/config/engine";
import type { LogFile, TreeEntry } from "@/types/shared";

// 예: logs/work/100-1.log 는 일꾼의 100번 실행, 첫 번째 시도다
const LOG_PATH: RegExp = /^logs\/([a-z]+)\/(\d+)-(\d+)\.log$/;

function isRoleKey(value: string): value is RoleKey {
  return Object.values(RoleKey).some((role: RoleKey): boolean => role === value);
}

export function getRunKey(file: Pick<LogFile, "runId" | "attempt">): string {
  return `${file.runId}-${file.attempt}`;
}

function readLogFile(path: string, bytes: number, allPaths: Set<string>): LogFile | null {
  const match: RegExpExecArray | null = LOG_PATH.exec(path);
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

type FileEntry = Pick<TreeEntry, "path" | "type" | "size">;

export function readLogFiles(entries: readonly FileEntry[]): LogFile[] {
  const files: FileEntry[] = entries.filter((entry: FileEntry): boolean => entry.type === "blob");
  const paths: Set<string> = new Set(files.map((file: FileEntry): string => file.path));
  const logs: LogFile[] = [];
  for (const file of files) {
    const log: LogFile | null = readLogFile(file.path, file.size ?? 0, paths);
    if (log !== null) {
      logs.push(log);
    }
  }
  return logs.sort(compareNewestFirst);
}

function compareNewestFirst(left: LogFile, right: LogFile): number {
  if (left.runId !== right.runId) {
    return right.runId - left.runId;
  }
  return right.attempt - left.attempt;
}
