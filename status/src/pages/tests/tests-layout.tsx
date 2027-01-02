import type { JSX } from "react";
import { Outlet } from "react-router";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";

const ITEMS: SubMenuItem[] = [
  { to: "/tests", label: "개요" },
  { to: "/tests/list", label: "테스트 목록" },
  { to: "/tests/runs", label: "실행 기록" },
  { to: "/tests/reports", label: "결과 보고" },
  { to: "/tests/captures", label: "캡처" },
  { to: "/tests/settings", label: "설정" },
];

export function TestsLayout(): JSX.Element {
  return (
    <section>
      <PageHeader title="E2E 테스트" description="테스터가 PR 마다 돌린 테스트와 그 결과예요." />
      <SubMenu items={ITEMS} />
      <Outlet />
    </section>
  );
}
