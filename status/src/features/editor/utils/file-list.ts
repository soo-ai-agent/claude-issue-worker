import { isBinaryPath } from "@/lib/github/contents";
import type { ChangedFile } from "@/types/changed-file";
import type { TreeEntry } from "@/types/tree-entry";

const FILE_MAX_BYTES = 1_000_000;

export function findFileEntry(entries: readonly TreeEntry[], path: string | null): TreeEntry | null {
  return entries.find((entry) => entry.type === "blob" && entry.path === path) ?? null;
}

export function canShowFile(entry: TreeEntry): boolean {
  return !isBinaryPath(entry.path) && (entry.size ?? 0) <= FILE_MAX_BYTES;
}

export function getFilePaths(entries: readonly TreeEntry[]): Set<string> {
  return new Set(entries.filter((entry) => entry.type === "blob").map((entry) => entry.path));
}

export function getChangedPaths(changes: readonly ChangedFile[], knownPaths: ReadonlySet<string>): Set<string> {
  return new Set(changes.map((change) => change.filename).filter((path) => knownPaths.has(path)));
}

export function filterEntriesByPath(entries: readonly TreeEntry[], paths: ReadonlySet<string>): TreeEntry[] {
  const wanted: string[] = [...paths];
  return entries.filter((entry) => paths.has(entry.path) || wanted.some((path) => path.startsWith(`${entry.path}/`)));
}

export function getTabPaths(openPaths: readonly string[], draftPaths: readonly string[], selectedPath: string | null, knownPaths: ReadonlySet<string>): string[] {
  const selectedPaths: string[] = selectedPath === null ? [] : [selectedPath];
  const paths = new Set<string>([...openPaths, ...draftPaths, ...selectedPaths]);
  return [...paths].filter((path) => knownPaths.has(path));
}

export function findTabAfterClose(tabs: readonly string[], closedPath: string): string | null {
  const rest = tabs.filter((tab) => tab !== closedPath);
  return rest[Math.min(tabs.indexOf(closedPath), rest.length - 1)] ?? null;
}
