// 왼쪽 메뉴를 접었는지를 기억하고, 여러 화면 조각이 함께 쓰게 나눠 준다
import { createContext, type ReactNode, useContext, useState } from "react";

import { loadFolded, saveFolded } from "@/lib/fold";

const MENU_FOLD_KEY = "claude-dashboard-menu-folded";

interface MenuFold {
  isFolded: boolean;
  toggle: () => void;
}

const MenuFoldContext = createContext<MenuFold | null>(null);

export function MenuFoldProvider({ children }: { children: ReactNode }) {
  const [isFolded, setIsFolded] = useState(() => loadFolded(MENU_FOLD_KEY));

  function toggle() {
    setIsFolded(!isFolded);
    saveFolded(MENU_FOLD_KEY, !isFolded);
  }

  return (
    <MenuFoldContext.Provider value={{ isFolded, toggle }}>{children}</MenuFoldContext.Provider>
  );
}

export function useMenuFold(): MenuFold {
  const menuFold = useContext(MenuFoldContext);
  if (menuFold === null) {
    throw new Error("useMenuFold 는 MenuFoldProvider 안에서만 부른다");
  }
  return menuFold;
}
