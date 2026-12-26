import { useSearchParams } from "react-router-dom";

/** 주소의 note 값으로 고른 노트입니다. 새로 고쳐도 남아요. */
export interface NoteSelection {
  // 고른 노트의 경로. 그래프를 보고 있으면 null
  readonly selectedPath: string | null;
  readonly open: (path: string) => void;
  // 노트를 닫고 그래프로 돌아간다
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
