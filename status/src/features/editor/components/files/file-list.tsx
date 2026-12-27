// 왼쪽의 파일 목록. 이슈의 코드면 바뀐 파일만 먼저 보여 준다
import { useCallback, useEffect, useMemo, useRef } from "react";

import { useFileAddress } from "@/features/editor/hooks/use-file-address";
import { filterEntriesByPath } from "@/features/editor/utils/file-list";
import { EntryTree } from "@/features/workspace/components/entry-tree";
import type { TreeEntry } from "@/types/shared";
import styles from "./files.module.css";

interface FileListProps {
  entries: TreeEntry[];
  changedPaths: Set<string>;
  draftPaths: string[];
  selectedPath: string | null;
  showsAll: boolean;
  isFolded: boolean;
  onSelect: (path: string) => void;
  onShowsAllChange: (showsAll: boolean) => void;
}

export function FileList({
  entries,
  changedPaths,
  draftPaths,
  selectedPath,
  showsAll,
  isFolded,
  onSelect,
  onShowsAllChange,
}: FileListProps) {
  const address = useFileAddress();
  const listRef = useRef<HTMLElement>(null);
  const selectedButtonRef = useRef<HTMLButtonElement>(null);
  const isOnlyChanged = changedPaths.size > 0 && !showsAll;

  // 파일이 많으면 나무를 그리는 데 오래 걸린다. 글자를 칠 때마다 다시 그리지 않게,
  // 나무에 넘기는 값(editedPaths, shownEntries, selectFile)은 내용이 달라질 때만 새로 만든다
  const editedPaths = useMemo(() => new Set(draftPaths), [draftPaths.join("\n")]);
  const shownEntries = useMemo(() => {
    if (!isOnlyChanged) {
      return entries;
    }
    return filterEntriesByPath(entries, new Set([...changedPaths, ...editedPaths]));
  }, [entries, isOnlyChanged, changedPaths, editedPaths]);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  });
  const selectFile = useCallback((path: string) => onSelectRef.current(path), []);

  // 고른 파일이 목록 밖에 있으면 가운데로 오게 굴린다
  useEffect(() => {
    const list = listRef.current;
    if (list === null || selectedButtonRef.current === null) {
      return;
    }
    const listBox = list.getBoundingClientRect();
    const buttonBox = selectedButtonRef.current.getBoundingClientRect();
    if (buttonBox.top < listBox.top || buttonBox.bottom > listBox.bottom) {
      const centerGap = (list.clientHeight - buttonBox.height) / 2;
      list.scrollTop += buttonBox.top - listBox.top - centerGap;
    }
  }, [address.path, isOnlyChanged, isFolded]);

  return (
    <nav
      ref={listRef}
      id="files-list"
      className={styles.tree}
      data-short={isOnlyChanged ? "" : undefined}
      aria-label="파일 목록"
    >
      {changedPaths.size > 0 && (
        <label className={styles.filter}>
          <input
            type="checkbox"
            checked={isOnlyChanged}
            onChange={(event) => onShowsAllChange(!event.target.checked)}
          />
          바뀐 파일만 보기 <span className="data">({changedPaths.size}개)</span>
        </label>
      )}
      <EntryTree
        entries={shownEntries}
        selectedPath={selectedPath}
        onSelect={selectFile}
        markedPaths={changedPaths}
        editedPaths={editedPaths}
        expandAll={isOnlyChanged}
        currentRef={selectedButtonRef}
      />
    </nav>
  );
}
