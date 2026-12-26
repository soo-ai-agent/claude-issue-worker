import type { ChangeEvent, JSX, ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { BRAIN_FOLDER } from "@/config/engine";
import { type NoteNavView, useNoteNav } from "@/features/brain/hooks/use-note-nav";
import { noteNameOf } from "@/features/brain/utils/note";
import styles from "./brain-vault.module.css";

interface NoteNavProps {
  readonly notePaths: readonly string[];
  readonly selectedPath: string | null;
  readonly onOpen: (path: string) => void;
  // 찾는 낱말이 없을 때 그리는 폴더 나무
  readonly children: ReactNode;
}

/** 노트를 이름으로 찾거나 폴더 나무에서 고르는 옆 칸입니다. */
export function NoteNav({notePaths, selectedPath, onOpen, children}: NoteNavProps): JSX.Element {
  const nav: NoteNavView = useNoteNav(notePaths);
  return (
    <nav className={styles.side} aria-label="노트">
      <input
        type="search"
        aria-label="노트 이름 찾기"
        placeholder="노트 이름 찾기"
        value={nav.search}
        onChange={(event: ChangeEvent<HTMLInputElement>): void => nav.changeSearch(event.target.value)}
      />
      {nav.isSearching
        ? (
          <ul className={styles.found}>
            {nav.found.length === 0
              ? <li><EmptyState compact title="맞는 노트가 없어요." description="다른 낱말로 찾아보세요." /></li>
              : <></>}
            {nav.found.map((path: string): JSX.Element => (
              <li key={path}>
                <Button className={styles.foundItem} aria-current={path === selectedPath ? "true" : undefined} onClick={(): void => onOpen(path)}>
                  {noteNameOf(path)}
                  <span className={styles.foundPath}>{path.slice(BRAIN_FOLDER.length + 1)}</span>
                </Button>
              </li>
            ))}
          </ul>
        )
        : children}
    </nav>
  );
}
