import { useCallback, useState } from "react";

import { loadFolded, saveFolded } from "@/lib/fold";

const MENU_FOLD_KEY: string = "claude-dashboard-menu-folded";

export interface MenuFoldSetting {
  readonly isFolded: boolean;
  readonly toggle: () => void;
}

export function useMenuFolded(): MenuFoldSetting {
  const [isFolded, setIsFolded] = useState<boolean>((): boolean => loadFolded(MENU_FOLD_KEY));

  const toggle: () => void = useCallback((): void => {
    setIsFolded(!isFolded);
    saveFolded(MENU_FOLD_KEY, !isFolded);
  }, [isFolded]);

  return { isFolded: isFolded, toggle: toggle };
}
