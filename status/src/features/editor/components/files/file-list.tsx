import { type ChangeEvent, type JSX, type ReactNode, type RefObject, useEffect, useRef } from "react";

import type { FileTreeSlot } from "@/features/editor/types/file-tree-slot";
import type { TreeEntry } from "@/types/tree-entry";
import styles from "./files.module.css";

interface FileListProps {
  readonly entries: readonly TreeEntry[];
  readonly selectedPath: string | null;
  readonly pathParam: string | null;
  readonly changedPaths: ReadonlySet<string>;
  readonly editedPaths: ReadonlySet<string>;
  readonly isOnlyChanged: boolean;
  readonly isFolded: boolean;
  readonly onSelect: (path: string) => void;
  readonly onShowAll: (showsAll: boolean) => void;
  readonly renderTree: (slot: FileTreeSlot) => ReactNode;
}

export function FileList(props: FileListProps): JSX.Element {
  const listRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const currentRef: RefObject<HTMLButtonElement | null> = useRef<HTMLButtonElement>(null);

  useEffect((): void => {
    const list: HTMLElement | null = listRef.current;
    if (list === null || currentRef.current === null) {
      return;
    }
    const box: DOMRect = list.getBoundingClientRect();
    const item: DOMRect = currentRef.current.getBoundingClientRect();
    if (item.top < box.top || item.bottom > box.bottom) {
      list.scrollTop += item.top - box.top - (list.clientHeight - item.height) / 2;
    }
  }, [props.pathParam, props.isOnlyChanged, props.isFolded]);

  return (
    <nav ref={listRef} id="files-list" className={styles.tree} data-short={props.isOnlyChanged ? "" : undefined} aria-label="파일 목록">
      {props.changedPaths.size === 0
        ? <></>
        : (
          <label className={styles.filter}>
            <input type="checkbox" checked={props.isOnlyChanged} onChange={(event: ChangeEvent<HTMLInputElement>): void => props.onShowAll(!event.target.checked)} />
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
        currentRef: currentRef,
      })}
    </nav>
  );
}
