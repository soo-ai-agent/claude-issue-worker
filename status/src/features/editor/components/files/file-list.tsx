import { type ReactNode, useEffect, useRef } from "react";

import type { FileTreeSlot } from "@/features/editor/types/file-tree-slot";
import type { TreeEntry } from "@/types/tree-entry";
import styles from "./files.module.css";

interface FileListProps {
  entries: TreeEntry[];
  selectedPath: string | null;
  pathParam: string | null;
  changedPaths: Set<string>;
  editedPaths: Set<string>;
  isOnlyChanged: boolean;
  isFolded: boolean;
  onSelect: (path: string) => void;
  onShowAll: (showsAll: boolean) => void;
  renderTree: (slot: FileTreeSlot) => ReactNode;
}

export function FileList(props: FileListProps) {
  const listRef = useRef<HTMLElement>(null);
  const currentRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const list = listRef.current;
    if (list === null || currentRef.current === null) {
      return;
    }
    const box = list.getBoundingClientRect();
    const item = currentRef.current.getBoundingClientRect();
    if (item.top < box.top || item.bottom > box.bottom) {
      list.scrollTop += item.top - box.top - (list.clientHeight - item.height) / 2;
    }
  }, [props.pathParam, props.isOnlyChanged, props.isFolded]);

  return (
    <nav
      ref={listRef}
      id="files-list"
      className={styles.tree}
      data-short={props.isOnlyChanged ? "" : undefined}
      aria-label="파일 목록"
    >
      {props.changedPaths.size === 0 ? null : (
        <label className={styles.filter}>
          <input
            type="checkbox"
            checked={props.isOnlyChanged}
            onChange={(event) => props.onShowAll(!event.target.checked)}
          />
          바뀐 파일만 보기 <span className="data">({props.changedPaths.size}개)</span>
        </label>
      )}
      {props.renderTree({
        entries: props.entries,
        selectedPath: props.selectedPath,
        onSelect: props.onSelect,
        markedPaths: props.changedPaths,
        editedPaths: props.editedPaths,
        expandAll: props.isOnlyChanged,
        currentRef,
      })}
    </nav>
  );
}
