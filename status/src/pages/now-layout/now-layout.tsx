import type { JSX } from "react";
import { Outlet, useLocation } from "react-router-dom";

import { HOME_PATH } from "@/config/paths";
import { NowBar } from "@/features/dashboard/components/now-bar";

export function NowLayout(): JSX.Element {
  const isHome: boolean = useLocation().pathname === HOME_PATH;
  return (
    <>
      {isHome ? null : <NowBar />}
      <Outlet />
    </>
  );
}
