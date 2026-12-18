import type { JSX } from "react";
import { Outlet } from "react-router-dom";

import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { TOKEN_PATH } from "@/config/dashboard";

const CONTROL_MENU: readonly SubMenuItem[] = [
  { to: "/control/automation", label: "자동화" },
  { to: "/control/new-issue", label: "새 이슈" },
  { to: TOKEN_PATH, label: "토큰" },
];

export function ControlLayout(): JSX.Element {
  return (
    <>
      <SubMenu items={CONTROL_MENU} />
      <Outlet />
    </>
  );
}
