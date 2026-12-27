import { useMemo } from "react";

import {
  getChangedPaths,
  filterEntriesByPath,
  getFilePaths,
} from "@/features/editor/utils/file-list";
import type { ChangedFile } from "@/types/changed-file";
import type { TreeEntry } from "@/types/tree-entry";

export interface FileLists {
  knownPaths: Set<string>;
  changedPaths: Set<string>;
  editedPaths: Set<string>;
  shownEntries: TreeEntry[];
  isOnlyChanged: boolean;
}

export function useFileLists(
  entries: TreeEntry[],
  changes: ChangedFile[],
  draftPaths: string[],
  showsAll: boolean,
): FileLists {
  const draftPathsKey = draftPaths.join("\n");
  const knownPaths = useMemo(() => getFilePaths(entries), [entries]);
  const changedPaths = useMemo(() => getChangedPaths(changes, knownPaths), [changes, knownPaths]);
  const editedPaths = useMemo(
    () => new Set(draftPathsKey === "" ? [] : draftPathsKey.split("\n")),
    [draftPathsKey],
  );
  const isOnlyChanged = changedPaths.size > 0 && !showsAll;
  const shownEntries = useMemo(
    () =>
      isOnlyChanged
        ? filterEntriesByPath(entries, new Set([...changedPaths, ...editedPaths]))
        : entries,
    [entries, isOnlyChanged, changedPaths, editedPaths],
  );
  return { knownPaths, changedPaths, editedPaths, shownEntries, isOnlyChanged };
}
