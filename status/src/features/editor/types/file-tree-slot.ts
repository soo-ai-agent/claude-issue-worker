import type { RefObject } from "react";

import type { TreeEntry } from "@/types/tree-entry";

/** 파일 나무를 그리는 쪽(화면)에 넘기는 값입니다. */
export interface FileTreeSlot {
  readonly entries: readonly TreeEntry[];
  readonly selectedPath: string | null;
  readonly onSelect: (path: string) => void;
  // 이 이슈에서 바뀐 파일
  readonly markedPaths: ReadonlySet<string>;
  // 아직 올리지 않은 내 수정이 있는 파일
  readonly editedPaths: ReadonlySet<string>;
  readonly expandAll: boolean;
  // 고른 파일의 버튼. 목록 칸이 이것을 보이게 민다
  readonly currentRef: RefObject<HTMLButtonElement | null>;
}
