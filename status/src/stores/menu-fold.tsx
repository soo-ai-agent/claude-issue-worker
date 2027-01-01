import { createContext, type ReactNode, useContext, useState, type Context, type JSX } from "react";

import { loadFolded, saveFolded } from "@/lib/fold";

const MENU_FOLD_KEY: string = "claude-dashboard-menu-folded";

export interface MenuFold {
  isFolded: boolean;
  toggle: () => void;
}

const MenuFoldContext: Context<MenuFold | null> = createContext<MenuFold | null>(null);

export function MenuFoldProvider({ children }: { children: ReactNode }): JSX.Element {
  const [isFolded, setIsFolded] = useState<boolean>((): boolean => loadFolded(MENU_FOLD_KEY));

  function toggle(): void {
    setIsFolded(!isFolded);
    saveFolded(MENU_FOLD_KEY, !isFolded);
  }

  return <MenuFoldContext.Provider value={{ isFolded, toggle }}>{children}</MenuFoldContext.Provider>;
}

export function useMenuFold(): MenuFold {
  const menuFold: MenuFold | null = useContext(MenuFoldContext);
  if (menuFold === null) {
    throw new Error("useMenuFold 는 MenuFoldProvider 안에서만 부른다");
  }
  return menuFold;
}
