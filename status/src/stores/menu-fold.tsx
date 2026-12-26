import { type Context, createContext, type JSX, type ReactNode, useContext, useMemo } from "react";

import { type MenuFoldSetting, useMenuFolded } from "@/stores/use-menu-folded";

const MenuFoldContext: Context<MenuFoldSetting | null> = createContext<MenuFoldSetting | null>(null);

export function MenuFoldProvider({ children }: { children: ReactNode }): JSX.Element {
  const { isFolded, toggle }: MenuFoldSetting = useMenuFolded();
  const value: MenuFoldSetting = useMemo((): MenuFoldSetting => ({ isFolded: isFolded, toggle: toggle }), [isFolded, toggle]);

  return <MenuFoldContext.Provider value={value}>{children}</MenuFoldContext.Provider>;
}

export function useMenuFold(): MenuFoldSetting {
  const value: MenuFoldSetting | null = useContext(MenuFoldContext);
  if (value === null) {
    throw new Error("useMenuFold 는 MenuFoldProvider 안에서만 부른다");
  }
  return value;
}
