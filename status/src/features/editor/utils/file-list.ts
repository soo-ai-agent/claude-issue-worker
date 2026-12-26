import { isBinaryPath } from "@/lib/github/contents";
import type { ChangedFile } from "@/types/changed-file";
import type { TreeEntry } from "@/types/tree-entry";

const FILE_MAX_BYTES: number = 1_000_000;

export function findFileEntry(entries: readonly TreeEntry[], path: string | null): TreeEntry | null {
  return entries.find((entry: TreeEntry): boolean => entry.type === "blob" && entry.path === path) ?? null;
}

export function canShowFile(entry: TreeEntry): boolean {
  return !isBinaryPath(entry.path) && (entry.size ?? 0) <= FILE_MAX_BYTES;
}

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
  const selectedPaths: string[] = selectedPath === null ? [] : [selectedPath];
  const paths: Set<string> = new Set([...openPaths, ...draftPaths, ...selectedPaths]);
  return [...paths].filter((path: string): boolean => knownPaths.has(path));
}

export function findTabAfterClose(tabs: readonly string[], closedPath: string): string | null {
  const rest: string[] = tabs.filter((tab: string): boolean => tab !== closedPath);
  return rest[Math.min(tabs.indexOf(closedPath), rest.length - 1)] ?? null;
}
