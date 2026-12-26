import { useMemo } from "react";

import { changedPathsOf, entriesWithin, filePathsOf } from "@/features/editor/utils/file-list";
import type { ChangedFile } from "@/types/changed-file";
import type { TreeEntry } from "@/types/tree-entry";

export interface FileLists {
  // 파일 목록에 있는 파일의 경로
  readonly knownPaths: ReadonlySet<string>;
  // 이 이슈에서 바뀐 파일의 경로
  readonly changedPaths: ReadonlySet<string>;
  // 아직 올리지 않은 내 수정이 있는 파일의 경로
  readonly editedPaths: ReadonlySet<string>;
  // 나무에 보일 것
  readonly shownEntries: readonly TreeEntry[];
  // 바뀐 파일만 보는 중인지
  readonly isOnlyChanged: boolean;
}

/**
 * 파일 나무에 넘길 목록들입니다.
 *
 * 글자를 칠 때마다 「파일」 화면이 다시 그려져요. 파일이 많은 저장소에서 버벅이지 않게, 다시 그리지 않는 파일 나무(memo)에 넘기는 값은 바뀔 때만 새로 만들어요.
 */
export function useFileLists(entries: readonly TreeEntry[], changes: readonly ChangedFile[], draftPaths: readonly string[], showsAll: boolean): FileLists {
  const draftPathsKey: string = draftPaths.join("\n");
  const knownPaths: Set<string> = useMemo((): Set<string> => filePathsOf(entries), [entries]);
  const changedPaths: Set<string> = useMemo((): Set<string> => changedPathsOf(changes, knownPaths), [changes, knownPaths]);
  const editedPaths: Set<string> = useMemo((): Set<string> => new Set(draftPathsKey === "" ? [] : draftPathsKey.split("\n")), [draftPathsKey]);
  const isOnlyChanged: boolean = changedPaths.size > 0 && !showsAll;
  const shownEntries: readonly TreeEntry[] = useMemo(
    (): readonly TreeEntry[] => (isOnlyChanged ? entriesWithin(entries, new Set([...changedPaths, ...editedPaths])) : entries),
    [entries, isOnlyChanged, changedPaths, editedPaths],
  );
  return { knownPaths: knownPaths, changedPaths: changedPaths, editedPaths: editedPaths, shownEntries: shownEntries, isOnlyChanged: isOnlyChanged };
}
