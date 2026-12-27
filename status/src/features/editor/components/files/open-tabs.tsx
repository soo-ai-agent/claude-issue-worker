import { useEffect, useRef } from "react";

import { OpenTab } from "@/features/editor/components/files/open-tab";
import styles from "./files.module.css";

interface OpenTabsProps {
  readonly paths: readonly string[];
  readonly selectedPath: string | null;
  readonly editedPaths: ReadonlySet<string>;
  readonly onSelect: (path: string) => void;
  readonly onClose: (path: string) => void;
}

export function OpenTabs({paths, selectedPath, editedPaths, onSelect, onClose}: OpenTabsProps) {
  const navRef = useRef<HTMLElement>(null);
  const currentRef = useRef<HTMLLIElement>(null);
  const closedIndexRef = useRef<number | null>(null);
  const buttonsRef = useRef<Map<string, HTMLButtonElement>>(new Map());

  useEffect(() => {
    const nav = navRef.current;
    if (nav === null || currentRef.current === null) {
      return;
    }
    const box = nav.getBoundingClientRect();
    const item = currentRef.current.getBoundingClientRect();
    if (item.left < box.left) {
      nav.scrollLeft += item.left - box.left;
    } else if (item.right > box.right) {
      nav.scrollLeft += item.right - box.right;
    }
  }, [selectedPath]);

  useEffect(() => {
    if (closedIndexRef.current === null) {
      return;
    }
    const nextPath = paths[Math.min(closedIndexRef.current, paths.length - 1)];
    buttonsRef.current.get(nextPath ?? "")?.focus();
    closedIndexRef.current = null;
  }, [paths.length]);

  function closeAt(path: string, index: number) {
    closedIndexRef.current = index;
    onClose(path);
  }

  function keepButton(path: string, button: HTMLButtonElement | null) {
    if (button === null) {
      buttonsRef.current.delete(path);
    } else {
      buttonsRef.current.set(path, button);
    }
  }

  return (
    <nav ref={navRef} className={styles.tabs} aria-label="열어 둔 파일">
      <ul>
        {paths.map((path, index) => (
          <OpenTab
            key={path}
            path={path}
            isSelected={path === selectedPath}
            isEdited={editedPaths.has(path)}
            canClose={!editedPaths.has(path) && paths.length > 1}
            itemRef={path === selectedPath ? currentRef : null}
            buttonRef={(button) => keepButton(path, button)}
            onSelect={() => onSelect(path)}
            onClose={() => closeAt(path, index)}
          />
        ))}
      </ul>
    </nav>
  );
}
