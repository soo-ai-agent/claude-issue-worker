import { RoleKey } from "@/config/engine";
import type { LogFile } from "@/types/log-file";
import type { TreeEntry } from "@/types/tree-entry";

const LOG_PATH: RegExp = /^logs\/([a-z]+)\/(\d+)-(\d+)\.log$/;

export function isRoleKey(value: string): value is RoleKey {
  return (Object.values(RoleKey) as string[]).includes(value);
}

export function getRunKey(file: Pick<LogFile, "runId" | "attempt">): string {
  return `${file.runId}-${file.attempt}`;
}

function readLogFile(path: string, bytes: number, allPaths: ReadonlySet<string>): LogFile | null {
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
  return files
    .map((file: TreeEntry): LogFile | null => readLogFile(file.path, file.size ?? 0, paths))
    .filter((log: LogFile | null): log is LogFile => log !== null)
    .sort((left: LogFile, right: LogFile): number => right.runId - left.runId || right.attempt - left.attempt);
}
