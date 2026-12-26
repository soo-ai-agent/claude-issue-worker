import { type Context, createContext, type JSX, type ReactNode, useContext, useMemo } from "react";

import { type MenuFoldSetting, useMenuFolded } from "@/stores/use-menu-folded";

const MenuFoldContext: Context<MenuFoldSetting | null> = createContext<MenuFoldSetting | null>(null);

/** 왼쪽 메뉴의 접힘을 갖습니다. 테마와 함께 바뀌지 않는 값이라 Context 를 따로 둬요. */
export function MenuFoldProvider({ children }: { children: ReactNode }): JSX.Element {
  const { isFolded, toggle }: MenuFoldSetting = useMenuFolded();
  const value: MenuFoldSetting = useMemo((): MenuFoldSetting => ({ isFolded: isFolded, toggle: toggle }), [isFolded, toggle]);

  return <MenuFoldContext.Provider value={value}>{children}</MenuFoldContext.Provider>;
}

/** 메뉴가 접혔는지와 접고 펴는 함수를 읽습니다. */
export function useMenuFold(): MenuFoldSetting {
  const value: MenuFoldSetting | null = useContext(MenuFoldContext);
  if (value === null) {
    throw new Error("useMenuFold 는 MenuFoldProvider 안에서만 부른다");
  }
  return value;
}
