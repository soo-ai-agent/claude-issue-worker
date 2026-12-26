import type { ChangedFile } from "@/types/changed-file";
import type { TreeEntry } from "@/types/tree-entry";

export function getFilePaths(entries: readonly TreeEntry[]): Set<string> {
  return new Set(entries.filter((entry: TreeEntry): boolean => entry.type === "blob").map((entry: TreeEntry): string => entry.path));
}

export function getChangedPaths(changes: readonly ChangedFile[], knownPaths: ReadonlySet<string>): Set<string> {
  return new Set(changes.map((change: ChangedFile): string => change.filename).filter((path: string): boolean => knownPaths.has(path)));
}

export function filterEntriesByPath(entries: readonly TreeEntry[], paths: ReadonlySet<string>): TreeEntry[] {
  const wanted: string[] = [...paths];
  return entries.filter((entry: TreeEntry): boolean => paths.has(entry.path) || wanted.some((path: string): boolean => path.startsWith(`${entry.path}/`)));
}

export function getTabPaths(openPaths: readonly string[], draftPaths: readonly string[], selectedPath: string | null, knownPaths: ReadonlySet<string>): string[] {
  return [...new Set([...openPaths, ...draftPaths, ...(selectedPath === null ? [] : [selectedPath])])].filter((path: string): boolean => knownPaths.has(path));
}

export function findTabAfterClose(tabs: readonly string[], closedPath: string): string | null {
  const rest: string[] = tabs.filter((tab: string): boolean => tab !== closedPath);
  return rest[Math.min(tabs.indexOf(closedPath), rest.length - 1)] ?? null;
}
