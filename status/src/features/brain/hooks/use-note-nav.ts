import { useState } from "react";

import { findNotes } from "@/features/brain/utils/note-list";

export interface NoteNavView {
  readonly search: string;
  readonly changeSearch: (search: string) => void;
  readonly isSearching: boolean;
  readonly found: readonly string[];
}

export function useNoteNav(notePaths: readonly string[]): NoteNavView {
  const [search, setSearch] = useState<string>("");
  const keyword: string = search.trim().toLowerCase();
  return { search: search, changeSearch: setSearch, isSearching: keyword !== "", found: findNotes(notePaths, keyword) };
}
