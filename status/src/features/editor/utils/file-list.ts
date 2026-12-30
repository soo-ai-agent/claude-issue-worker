import { isBinaryPath } from "@/lib/github/contents";
import type { ChangedFile, TreeEntry } from "@/types/shared";

const FILE_MAX_BYTES = 1_000_000;

export function findFileEntry(entries: TreeEntry[], path: string | null): TreeEntry | null {
  return entries.find((entry) => entry.type === "blob" && entry.path === path) ?? null;
}

export function canShowFile(entry: TreeEntry): boolean {
  const size = entry.size ?? 0;
  return !isBinaryPath(entry.path) && size <= FILE_MAX_BYTES;
}

export function getFilePaths(entries: TreeEntry[]): Set<string> {
  const files = entries.filter((entry) => entry.type === "blob");
  return new Set(files.map((file) => file.path));
}

export function getChangedPaths(changes: ChangedFile[], knownPaths: Set<string>): Set<string> {
  const paths = changes.map((change) => change.filename);
  return new Set(paths.filter((path) => knownPaths.has(path)));
}

export function filterEntriesByPath(entries: TreeEntry[], paths: Set<string>): TreeEntry[] {
  const pathList = [...paths];
  return entries.filter((entry) => {
    const hasPathInside = pathList.some((path) => path.startsWith(`${entry.path}/`));
    return paths.has(entry.path) || hasPathInside;
  });
}

export function getTabPaths(
  openPaths: string[],
  draftPaths: string[],
  selectedPath: string | null,
  knownPaths: Set<string>,
): string[] {
  const paths = new Set([...openPaths, ...draftPaths]);
  if (selectedPath !== null) {
    paths.add(selectedPath);
  }
  return [...paths].filter((path) => knownPaths.has(path));
}

export function findTabAfterClose(tabs: string[], closedPath: string): string | null {
  const rest = tabs.filter((tab) => tab !== closedPath);
  const nextIndex = Math.min(tabs.indexOf(closedPath), rest.length - 1);
  return rest[nextIndex] ?? null;
}
