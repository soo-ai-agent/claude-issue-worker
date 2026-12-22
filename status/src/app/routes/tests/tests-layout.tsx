import type { JSX } from "react";
import { Outlet } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { TESTS_PATH } from "@/config/dashboard";

const ITEMS: readonly SubMenuItem[] = [
  { to: TESTS_PATH, label: "개요" },
  { to: `${TESTS_PATH}/list`, label: "테스트 목록" },
  { to: `${TESTS_PATH}/runs`, label: "실행 기록" },
  { to: `${TESTS_PATH}/reports`, label: "결과 보고" },
  { to: `${TESTS_PATH}/captures`, label: "캡처" },
  { to: `${TESTS_PATH}/settings`, label: "설정" },
];

export function TestsLayout(): JSX.Element {
  return (
    <section>
      <PageHeader
        title="E2E 테스트"
        description="테스터가 PR 마다 완료 기준으로 테스트를 쓰고, 검사 명령을 돌려 판정해요. 어떤 테스트가 있는지와 결과, 보고, 화면 캡처를 여기서 봐요."
      >
        {null}
      </PageHeader>
      <SubMenu items={ITEMS} />
      <Outlet />
    </section>
  );
}
