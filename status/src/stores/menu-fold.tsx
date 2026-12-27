import { createContext, type ReactNode, useContext, useMemo } from "react";

import { type MenuFoldSetting, useMenuFolded } from "@/stores/use-menu-folded";

const MenuFoldContext = createContext<MenuFoldSetting | null>(null);

export function MenuFoldProvider({ children }: { children: ReactNode }) {
  const { isFolded, toggle } = useMenuFolded();
  const value = useMemo((): MenuFoldSetting => ({ isFolded: isFolded, toggle: toggle }), [isFolded, toggle]);

  return <MenuFoldContext.Provider value={value}>{children}</MenuFoldContext.Provider>;
}

export function useMenuFold(): MenuFoldSetting {
  const value = useContext(MenuFoldContext);
  if (value === null) {
    throw new Error("useMenuFold 는 MenuFoldProvider 안에서만 부른다");
  }
  return value;
}
