import type { BrainEntry } from "@/features/brain/types/brain-entry";

/** 폴더 나무를 그리는 쪽(화면)에 넘기는 값입니다. 나무 컴포넌트는 다른 기능의 것이라 화면이 이 값으로 이어 줘요. */
export interface NoteTreeSlot {
  readonly entries: readonly BrainEntry[];
  readonly selectedPath: string | null;
  readonly onSelect: (path: string) => void;
}
