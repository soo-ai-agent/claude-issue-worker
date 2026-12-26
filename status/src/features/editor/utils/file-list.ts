import type { ChangedFile } from "@/types/changed-file";
import type { TreeEntry } from "@/types/tree-entry";

/** 파일 목록에서 파일(폴더 말고)의 경로만 모읍니다. */
export function filePathsOf(entries: readonly TreeEntry[]): Set<string> {
  return new Set(entries.filter((entry: TreeEntry): boolean => entry.type === "blob").map((entry: TreeEntry): string => entry.path));
}

/** 바뀐 파일 가운데 지금 파일 목록에 있는 것의 경로입니다. */
export function changedPathsOf(changes: readonly ChangedFile[], knownPaths: ReadonlySet<string>): Set<string> {
  return new Set(changes.map((change: ChangedFile): string => change.filename).filter((path: string): boolean => knownPaths.has(path)));
}

/** 파일 목록에서 고른 파일과 그 파일이 든 폴더만 남깁니다. */
export function entriesWithin(entries: readonly TreeEntry[], paths: ReadonlySet<string>): TreeEntry[] {
  const wanted: string[] = [...paths];
  return entries.filter((entry: TreeEntry): boolean => paths.has(entry.path) || wanted.some((path: string): boolean => path.startsWith(`${entry.path}/`)));
}

/** 탭으로 보일 파일입니다. 연 파일, 고치는 중인 파일, 고른 파일 순서이고 파일 목록에 없는 것은 뺍니다. */
export function tabPathsOf(openPaths: readonly string[], draftPaths: readonly string[], selectedPath: string | null, knownPaths: ReadonlySet<string>): string[] {
  return [...new Set([...openPaths, ...draftPaths, ...(selectedPath === null ? [] : [selectedPath])])].filter((path: string): boolean => knownPaths.has(path));
}

/** 탭 하나를 닫은 뒤 고를 파일입니다. 그 자리에 온 탭, 마지막이었으면 앞 탭이에요. 남은 탭이 없으면 null. */
export function pathAfterClose(tabs: readonly string[], closedPath: string): string | null {
  const rest: string[] = tabs.filter((tab: string): boolean => tab !== closedPath);
  return rest[Math.min(tabs.indexOf(closedPath), rest.length - 1)] ?? null;
}
