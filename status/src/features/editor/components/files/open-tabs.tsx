import { type JSX, type RefObject, useEffect, useRef } from "react";

import { OpenTab } from "@/features/editor/components/files/open-tab";
import styles from "./files.module.css";

interface OpenTabsProps {
  readonly paths: readonly string[];
  readonly selectedPath: string | null;
  readonly editedPaths: ReadonlySet<string>;
  readonly onSelect: (path: string) => void;
  readonly onClose: (path: string) => void;
}

export function OpenTabs({paths, selectedPath, editedPaths, onSelect, onClose}: OpenTabsProps): JSX.Element {
  const navRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const currentRef: RefObject<HTMLLIElement | null> = useRef<HTMLLIElement>(null);
  const closedIndexRef: RefObject<number | null> = useRef<number | null>(null);
  const buttonsRef: RefObject<Map<string, HTMLButtonElement>> = useRef<Map<string, HTMLButtonElement>>(new Map());

  useEffect((): void => {
    const nav: HTMLElement | null = navRef.current;
    if (nav === null || currentRef.current === null) {
      return;
    }
    const box: DOMRect = nav.getBoundingClientRect();
    const item: DOMRect = currentRef.current.getBoundingClientRect();
    if (item.left < box.left) {
      nav.scrollLeft += item.left - box.left;
    } else if (item.right > box.right) {
      nav.scrollLeft += item.right - box.right;
    }
  }, [selectedPath]);

  useEffect((): void => {
    if (closedIndexRef.current === null) {
      return;
    }
    const nextPath: string | undefined = paths[Math.min(closedIndexRef.current, paths.length - 1)];
    buttonsRef.current.get(nextPath ?? "")?.focus();
    closedIndexRef.current = null;
  }, [paths.length]);

  function closeAt(path: string, index: number): void {
    closedIndexRef.current = index;
    onClose(path);
  }

  function keepButton(path: string, button: HTMLButtonElement | null): void {
    if (button === null) {
      buttonsRef.current.delete(path);
    } else {
      buttonsRef.current.set(path, button);
    }
  }

  return (
    <nav ref={navRef} className={styles.tabs} aria-label="열어 둔 파일">
      <ul>
        {paths.map((path: string, index: number): JSX.Element => (
          <OpenTab
            key={path}
            path={path}
            isSelected={path === selectedPath}
            isEdited={editedPaths.has(path)}
            canClose={!editedPaths.has(path) && paths.length > 1}
            itemRef={path === selectedPath ? currentRef : null}
            buttonRef={(button: HTMLButtonElement | null): void => keepButton(path, button)}
            onSelect={(): void => onSelect(path)}
            onClose={(): void => closeAt(path, index)}
          />
        ))}
      </ul>
    </nav>
  );
}
