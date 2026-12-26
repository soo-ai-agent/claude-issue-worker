import { useMemo } from "react";

import { changedPathsOf, entriesWithin, filePathsOf } from "@/features/editor/utils/file-list";
import type { ChangedFile } from "@/types/changed-file";
import type { TreeEntry } from "@/types/tree-entry";

export interface FileLists {
  readonly knownPaths: ReadonlySet<string>;
  readonly changedPaths: ReadonlySet<string>;
  readonly editedPaths: ReadonlySet<string>;
  readonly shownEntries: readonly TreeEntry[];
  readonly isOnlyChanged: boolean;
}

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
