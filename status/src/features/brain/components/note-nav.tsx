import type { ChangeEvent, JSX, ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { BRAIN_FOLDER } from "@/config/engine";
import { type NoteNavView, useNoteNav } from "@/features/brain/hooks/use-note-nav";
import { getNoteName } from "@/features/brain/utils/note";
import styles from "./brain-vault.module.css";

interface NoteNavProps {
  readonly notePaths: readonly string[];
  readonly selectedPath: string | null;
  readonly onOpen: (path: string) => void;
  readonly children: ReactNode;
}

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
            {nav.foundPaths.length === 0
              ? <li><EmptyState compact title="맞는 노트가 없어요." description="다른 낱말로 찾아보세요." /></li>
              : <></>}
            {nav.foundPaths.map((path: string): JSX.Element => (
              <li key={path}>
                <Button className={styles.foundItem} aria-current={path === selectedPath ? "true" : undefined} onClick={(): void => onOpen(path)}>
                  {getNoteName(path)}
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
