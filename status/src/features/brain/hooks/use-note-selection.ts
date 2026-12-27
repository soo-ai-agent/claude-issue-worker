import { useSearchParams } from "react-router-dom";

export interface NoteSelection {
  readonly selectedPath: string | null;
  readonly open: (path: string) => void;
  readonly close: () => void;
}

export function useNoteSelection(): NoteSelection {
  const [searchParams, setSearchParams] = useSearchParams();

  function open(path: string) {
    setSearchParams({ note: path });
  }

  function close() {
    setSearchParams({});
  }

  return { selectedPath: searchParams.get("note"), open: open, close: close };
}
