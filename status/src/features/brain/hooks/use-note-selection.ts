import { useSearchParams } from "react-router-dom";

export interface NoteSelection {
  selectedPath: string | null;
  open: (path: string) => void;
  close: () => void;
}

export function useNoteSelection(): NoteSelection {
  const [searchParams, setSearchParams] = useSearchParams();

  function open(path: string) {
    setSearchParams({ note: path });
  }

  function close() {
    setSearchParams({});
  }

  return { selectedPath: searchParams.get("note"), open, close };
}
