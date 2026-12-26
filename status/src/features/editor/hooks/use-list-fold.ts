import { useState } from "react";

import { loadFolded, saveFolded } from "@/lib/fold";

const LIST_FOLD_KEY: string = "claude-dashboard-files-list-folded";

/** 파일 목록 칸을 접었는지입니다. 접으면 편집 칸이 그 자리까지 넓어져요. 이 브라우저에 저장해 다음에도 이어 가요. */
export interface ListFold {
  readonly isFolded: boolean;
  readonly toggle: () => void;
}

export function useListFold(): ListFold {
  const [isFolded, setIsFolded] = useState<boolean>((): boolean => loadFolded(LIST_FOLD_KEY));

  function toggle(): void {
    setIsFolded(!isFolded);
    saveFolded(LIST_FOLD_KEY, !isFolded);
  }

  return { isFolded: isFolded, toggle: toggle };
}
