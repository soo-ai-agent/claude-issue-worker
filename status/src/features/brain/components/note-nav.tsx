import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { BRAIN_FOLDER } from "@/config/engine";
import { useNoteNav } from "@/features/brain/hooks/use-note-nav";
import { getNoteName } from "@/features/brain/utils/note";
import styles from "./brain-vault.module.css";

interface NoteNavProps {
  notePaths: string[];
  selectedPath: string | null;
  onOpen: (path: string) => void;
  children: ReactNode;
}

export function NoteNav({ notePaths, selectedPath, onOpen, children }: NoteNavProps) {
  const nav = useNoteNav(notePaths);
  return (
    <nav className={styles.side} aria-label="노트">
      <input
        type="search"
        aria-label="노트 이름 찾기"
        placeholder="노트 이름 찾기"
        value={nav.search}
        onChange={(event) => nav.changeSearch(event.target.value)}
      />
      {nav.isSearching ? (
        <ul className={styles.found}>
          {nav.foundPaths.length === 0 && (
            <li>
              <EmptyState
                compact
                title="맞는 노트가 없어요."
                description="다른 낱말로 찾아보세요."
              />
            </li>
          )}
          {nav.foundPaths.map((path) => (
            <li key={path}>
              <Button
                className={styles.foundItem}
                aria-current={path === selectedPath ? "true" : undefined}
                onClick={() => onOpen(path)}
              >
                {getNoteName(path)}
                <span className={styles.foundPath}>{path.slice(BRAIN_FOLDER.length + 1)}</span>
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        children
      )}
    </nav>
  );
}
