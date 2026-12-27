import { useState } from "react";

import { loadFolded, saveFolded } from "@/lib/fold";

const LIST_FOLD_KEY = "claude-dashboard-files-list-folded";

export interface ListFold {
  readonly isFolded: boolean;
  readonly toggle: () => void;
}

export function useListFold(): ListFold {
  const [isFolded, setIsFolded] = useState<boolean>(() => loadFolded(LIST_FOLD_KEY));

  function toggle() {
    setIsFolded(!isFolded);
    saveFolded(LIST_FOLD_KEY, !isFolded);
  }

  return { isFolded: isFolded, toggle: toggle };
}
