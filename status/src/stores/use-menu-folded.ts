import { useCallback, useState } from "react";

import { loadFolded, saveFolded } from "@/lib/fold";

const MENU_FOLD_KEY: string = "claude-dashboard-menu-folded";

export interface MenuFoldSetting {
  readonly isFolded: boolean;
  readonly toggle: () => void;
}

/**
 * 왼쪽 메뉴를 아이콘만 남기고 접었는지의 설정입니다. 저장소 키, 기본값(펴짐), 읽기, 저장을 모두 맡아요.
 * MenuFoldProvider 안에서만 부릅니다. 다른 곳은 useMenuFold() 로 읽어요.
 */
// ponytail: 다른 탭에서 접어도 이 탭은 따라 접지 않는다. 새로 고치면 맞춰진다
export function useMenuFolded(): MenuFoldSetting {
  const [isFolded, setIsFolded] = useState<boolean>((): boolean => loadFolded(MENU_FOLD_KEY));

  // Context value 의 의존성이라 접힘이 바뀔 때만 새 함수가 되게 묶는다
  const toggle: () => void = useCallback((): void => {
    setIsFolded(!isFolded);
    saveFolded(MENU_FOLD_KEY, !isFolded);
  }, [isFolded]);

  return { isFolded: isFolded, toggle: toggle };
}
