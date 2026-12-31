import type { JSX } from "react";
import { Outlet } from "react-router";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { TESTS_PATH } from "@/config/paths";
import { PageContainer } from "@/components/layouts/page-container";

const ITEMS: SubMenuItem[] = [
  { to: TESTS_PATH, label: "개요" },
  { to: `${TESTS_PATH}/list`, label: "테스트 목록" },
  { to: `${TESTS_PATH}/runs`, label: "실행 기록" },
  { to: `${TESTS_PATH}/reports`, label: "결과 보고" },
  { to: `${TESTS_PATH}/captures`, label: "캡처" },
  { to: `${TESTS_PATH}/settings`, label: "설정" },
];

export function TestsLayout(): JSX.Element {
  return (
    <PageContainer>
      <TestsLayoutContent />
    </PageContainer>
  );
}

function TestsLayoutContent(): JSX.Element {
  return (
    <section>
      <PageHeader title="E2E 테스트" description="테스터가 PR 마다 돌린 테스트와 그 결과예요." />
      <SubMenu items={ITEMS} />
      <Outlet />
    </section>
  );
}
