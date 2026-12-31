import { isBinaryPath } from "@/lib/github/contents";
import type { ChangedFile } from "@/types/changed-file";
import type { TreeEntry } from "@/types/tree-entry";

const FILE_MAX_BYTES: number = 1_000_000;

export function findFileEntry(entries: readonly TreeEntry[], path: string | null): TreeEntry | null {
  return entries.find((entry: TreeEntry): boolean => entry.type === "blob" && entry.path === path) ?? null;
}

export function canShowFile(entry: TreeEntry): boolean {
  const size: number = entry.size ?? 0;
  return !isBinaryPath(entry.path) && size <= FILE_MAX_BYTES;
}

export function getFilePaths(entries: readonly TreeEntry[]): Set<string> {
  const files: TreeEntry[] = entries.filter((entry: TreeEntry): boolean => entry.type === "blob");
  return new Set(files.map((file: TreeEntry): string => file.path));
}

export function getChangedPaths(changes: readonly ChangedFile[], knownPaths: Set<string>): Set<string> {
  const paths: string[] = changes.map((change: ChangedFile): string => change.filename);
  return new Set(paths.filter((path: string): boolean => knownPaths.has(path)));
}

export function filterEntriesByPath(entries: readonly TreeEntry[], paths: Set<string>): TreeEntry[] {
  const pathList: string[] = [...paths];
  return entries.filter((entry: TreeEntry): boolean => {
    const hasPathInside: boolean = pathList.some((path: string): boolean => path.startsWith(`${entry.path}/`));
    return paths.has(entry.path) || hasPathInside;
  });
}

export function getTabPaths(openPaths: readonly string[], draftPaths: readonly string[], selectedPath: string | null, knownPaths: Set<string>): string[] {
  const paths: Set<string> = new Set([...openPaths, ...draftPaths]);
  if (selectedPath !== null) {
    paths.add(selectedPath);
  }
  return [...paths].filter((path: string): boolean => knownPaths.has(path));
}

export function findTabAfterClose(tabs: readonly string[], closedPath: string): string | null {
  const rest: string[] = tabs.filter((tab: string): boolean => tab !== closedPath);
  const nextIndex: number = Math.min(tabs.indexOf(closedPath), rest.length - 1);
  return rest[nextIndex] ?? null;
}
