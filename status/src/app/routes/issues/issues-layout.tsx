import type { JSX } from "react";
import { Link, Outlet } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { ISSUES_PATH, NEW_ISSUE_PATH } from "@/config/dashboard";

const ISSUES_MENU: readonly SubMenuItem[] = [
  { to: ISSUES_PATH, label: "목록" },
  { to: "/issues/flow", label: "흐름" },
  { to: "/issues/person", label: "사람 확인 필요" },
];

export function IssuesLayout(): JSX.Element {
  return (
    <>
      <PageHeader title="이슈" description="claude 라벨이 붙은 이슈 목록이에요. 단계별로 나눠 보고 새 이슈를 맡길 수 있어요.">
        <Link className="button" data-variant="primary" to={NEW_ISSUE_PATH}>새 이슈</Link>
      </PageHeader>
      <SubMenu items={ISSUES_MENU} />
      <Outlet />
    </>
  );
}
