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

// 바뀐 파일 가운데 지워진 것은 목록에 없으므로 뺀다
export function getChangedPaths(changes: ChangedFile[], knownPaths: Set<string>): Set<string> {
  const paths = changes.map((change) => change.filename);
  return new Set(paths.filter((path) => knownPaths.has(path)));
}

// 고른 파일과, 그 파일이 든 폴더만 남긴다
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

// 닫은 탭의 자리에 오는 탭. 맨 끝을 닫았으면 그 앞의 탭이다
export function findTabAfterClose(tabs: string[], closedPath: string): string | null {
  const rest = tabs.filter((tab) => tab !== closedPath);
  const nextIndex = Math.min(tabs.indexOf(closedPath), rest.length - 1);
  return rest[nextIndex] ?? null;
}
