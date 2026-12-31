import { RoleKey } from "@/config/engine";
import type { LogFile } from "@/types/log-file";
import type { TreeEntry } from "@/types/tree-entry";

// 예: logs/work/100-1.log 는 일꾼의 100번 실행, 첫 번째 시도다
const LOG_PATH: RegExp = /^logs\/([a-z]+)\/(\d+)-(\d+)\.log$/;

function isRoleKey(value: string): value is RoleKey {
  return (Object.values(RoleKey) as string[]).includes(value);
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

export function readLogFiles(entries: readonly TreeEntry[]): LogFile[] {
  const files: TreeEntry[] = entries.filter((entry: TreeEntry): boolean => entry.type === "blob");
  const paths: Set<string> = new Set(files.map((file: TreeEntry): string => file.path));
  const logs: (LogFile | null)[] = files.map((file: TreeEntry): LogFile | null => readLogFile(file.path, file.size ?? 0, paths));
  return logs.filter((log: LogFile | null): log is LogFile => log !== null).sort(compareNewestFirst);
}

function compareNewestFirst(left: LogFile, right: LogFile): number {
  if (left.runId !== right.runId) {
    return right.runId - left.runId;
  }
  return right.attempt - left.attempt;
}
