import { useSearchParams } from "react-router-dom";

export interface NoteSelection {
  readonly selectedPath: string | null;
  readonly open: (path: string) => void;
  readonly close: () => void;
}

export function useNoteSelection(): NoteSelection {
  const [searchParams, setSearchParams]: ReturnType<typeof useSearchParams> = useSearchParams();

  function open(path: string): void {
    setSearchParams({ note: path });
  }

  function close(): void {
    setSearchParams({});
  }

  return { selectedPath: searchParams.get("note"), open: open, close: close };
}
