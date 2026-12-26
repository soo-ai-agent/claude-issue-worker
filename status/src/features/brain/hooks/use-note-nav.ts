import { useState } from "react";

import { findNotes } from "@/features/brain/utils/note-list";

/** 노트 목록 칸이 그릴 값입니다. 찾는 낱말이 비어 있으면(isSearching 이 false) 폴더 나무를 그려요. */
export interface NoteNavView {
  readonly search: string;
  readonly changeSearch: (search: string) => void;
  readonly isSearching: boolean;
  // 이름에 찾는 낱말이 든 노트의 경로
  readonly found: readonly string[];
}

export function useNoteNav(notePaths: readonly string[]): NoteNavView {
  const [search, setSearch] = useState<string>("");
  const keyword: string = search.trim().toLowerCase();
  return { search: search, changeSearch: setSearch, isSearching: keyword !== "", found: findNotes(notePaths, keyword) };
}
