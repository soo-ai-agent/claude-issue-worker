import { useCallback, useEffect, useMemo, useRef, type ChangeEvent, type JSX, type RefObject } from "react";

import { useFileAddress } from "@/features/editor/hooks/use-file-address";
import { filterEntriesByPath } from "@/features/editor/utils/file-list";
import { FileTreeView } from "@/features/editor/components/files/file-tree-view";
import { buildTree, type TreeNode } from "@/features/editor/utils/file-tree";
import type { TreeEntry } from "@/types/tree-entry";
import styles from "./files.module.css";
import baseStyles from "@/components/ui/base.module.css";

interface FileListProps {
  entries: TreeEntry[];
  changedPaths: Set<string>;
  draftPaths: string[];
  selectedPath: string | null;
  isAllFilesShown: boolean;
  isFolded: boolean;
  onSelect: (path: string) => void;
  onAllFilesShownChange: (isAllFilesShown: boolean) => void;
}

export function FileList({ entries, changedPaths, draftPaths, selectedPath, isAllFilesShown, isFolded, onSelect, onAllFilesShownChange }: FileListProps): JSX.Element {
  const address = useFileAddress();
  const listRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const selectedButtonRef: RefObject<HTMLButtonElement | null> = useRef<HTMLButtonElement>(null);
  const isOnlyChanged: boolean = changedPaths.size > 0 && !isAllFilesShown;

  // 파일이 많으면 나무를 그리는 데 오래 걸린다. 글자를 칠 때마다 다시 그리지 않게,
  // 나무에 넘기는 값(editedPaths, nodes, selectFile)은 내용이 달라질 때만 새로 만든다
  const editedPaths: Set<string> = useMemo((): Set<string> => new Set(draftPaths), [draftPaths.join("\n")]);
  const shownEntries: TreeEntry[] = useMemo((): TreeEntry[] => {
    if (!isOnlyChanged) {
      return entries;
    }
    return filterEntriesByPath(entries, new Set([...changedPaths, ...editedPaths]));
  }, [entries, isOnlyChanged, changedPaths, editedPaths]);
  const nodes: TreeNode[] = useMemo((): TreeNode[] => buildTree(shownEntries, ""), [shownEntries]);
  const onSelectRef: RefObject<(path: string) => void> = useRef(onSelect);
  useEffect((): void => {
    onSelectRef.current = onSelect;
  });
  const selectFile: (path: string) => void = useCallback((path: string): void => onSelectRef.current(path), []);

  useEffect((): void => {
    const list: HTMLElement | null = listRef.current;
    if (list === null || selectedButtonRef.current === null) {
      return;
    }
    const listBox: DOMRect = list.getBoundingClientRect();
    const buttonBox: DOMRect = selectedButtonRef.current.getBoundingClientRect();
    if (buttonBox.top < listBox.top || buttonBox.bottom > listBox.bottom) {
      const centerGap: number = (list.clientHeight - buttonBox.height) / 2;
      list.scrollTop += buttonBox.top - listBox.top - centerGap;
    }
  }, [address.path, isOnlyChanged, isFolded]);

  return (
    <nav ref={listRef} id="files-list" className={styles.tree} data-short={isOnlyChanged ? "" : undefined} aria-label="파일 목록">
      {changedPaths.size > 0 ? (
        <label className={styles.filter}>
          <input type="checkbox" checked={isOnlyChanged} onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => onAllFilesShownChange(!event.target.checked)} />
          바뀐 파일만 보기 <span className={baseStyles.data}>({changedPaths.size}개)</span>
        </label>
      ) : (
        <></>
      )}
      <FileTreeView nodes={nodes} selectedPath={selectedPath} onSelect={selectFile} markedPaths={changedPaths} editedPaths={editedPaths} expandAll={isOnlyChanged} currentRef={selectedButtonRef} />
    </nav>
  );
}
