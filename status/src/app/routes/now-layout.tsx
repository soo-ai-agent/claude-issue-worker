import type { JSX } from "react";
import { Outlet, useLocation } from "react-router-dom";

import { HOME_PATH } from "@/config/dashboard";
import { NowBar } from "@/features/dashboard/components/now-bar";

/** 화면 위에 엔진이 지금 무엇을 하는지 한 줄로 보여 주고, 그 아래에 화면을 그려요. 홈에서만 그 줄을 빼요. */
export function NowLayout(): JSX.Element {
  // 홈은 맨 위 한 문장 판정이 같은 내용을 더 크게 보여 준다
  const isHome: boolean = useLocation().pathname === HOME_PATH;
  return (
    <>
      {isHome ? null : <NowBar />}
      <Outlet />
    </>
  );
}
