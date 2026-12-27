import { useState } from "react";

import { findNotes } from "@/features/brain/utils/note-list";

export interface NoteNavView {
  search: string;
  changeSearch: (search: string) => void;
  isSearching: boolean;
  foundPaths: string[];
}

export function useNoteNav(notePaths: string[]): NoteNavView {
  const [search, setSearch] = useState("");
  const keyword = search.trim().toLowerCase();
  return {
    search,
    changeSearch: setSearch,
    isSearching: keyword !== "",
    foundPaths: findNotes(notePaths, keyword),
  };
}
