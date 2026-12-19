import type { JSX } from "react";
import { Link, Outlet } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { ISSUE_DRAFT_WORKSPACE, ISSUES_PATH, NEW_ISSUE_PATH } from "@/config/dashboard";
import { useGetThreads } from "@/features/workspace/hooks/use-get-threads";
import type { Thread } from "@/features/workspace/types/workspace";

const ISSUES_MENU: readonly SubMenuItem[] = [
  { to: ISSUES_PATH, label: "목록" },
  { to: "/issues/flow", label: "흐름" },
  { to: "/issues/person", label: "사람 확인 필요" },
];

export function IssuesLayout(): JSX.Element {
  // 이슈로 맡기기 전에 멈춘 초안 대화가 있으면 이어 하러 갈 길을 보인다
  const draftCount: number = (useGetThreads(ISSUE_DRAFT_WORKSPACE).data ?? [])
    .filter((thread: Thread) => thread.turns.length > 0).length;
  return (
    <>
      <PageHeader title="이슈" description="claude 라벨이 붙은 이슈 목록이에요. 단계별로 나눠 보고 새 이슈를 맡길 수 있어요.">
        {draftCount === 0 ? null : <Link className="button" to={NEW_ISSUE_PATH}>이어 할 초안 대화 {draftCount}개</Link>}
        <Link className="button" data-variant="primary" to={NEW_ISSUE_PATH}>새 이슈</Link>
      </PageHeader>
      <SubMenu items={ISSUES_MENU} />
      <Outlet />
    </>
  );
}
