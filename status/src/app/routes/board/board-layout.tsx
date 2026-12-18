import type { JSX } from "react";
import { Outlet } from "react-router-dom";

import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";

const BOARD_MENU: readonly SubMenuItem[] = [
  { to: "/board/flow", label: "흐름" },
  { to: "/board/person", label: "사람 확인 필요" },
];

export function BoardLayout(): JSX.Element {
  return (
    <>
      <SubMenu items={BOARD_MENU} />
      <Outlet />
    </>
  );
}
