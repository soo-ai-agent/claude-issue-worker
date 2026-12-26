import { useState } from "react";

import { findNotes } from "@/features/brain/utils/note-list";

export interface NoteNavView {
  readonly search: string;
  readonly changeSearch: (search: string) => void;
  readonly isSearching: boolean;
  readonly foundPaths: readonly string[];
}

export function useNoteNav(notePaths: readonly string[]): NoteNavView {
  const [search, setSearch] = useState<string>("");
  const keyword: string = search.trim().toLowerCase();
  return { search: search, changeSearch: setSearch, isSearching: keyword !== "", foundPaths: findNotes(notePaths, keyword) };
}
