import type { JSX } from "react";
import { Link, Outlet } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { DRAFTS_PATH, ISSUE_DRAFT_WORKSPACE, ISSUES_PATH, NEW_ISSUE_PATH } from "@/config/dashboard";
import { useGetThreads } from "@/features/workspace/hooks/use-get-threads";
import type { Thread } from "@/features/workspace/types/workspace";


export function IssuesLayout(): JSX.Element {
  // 아직 이슈로 만들지 않은 초안 대화 수를 탭에 보여 이어 할 대화가 있다는 것을 알린다
  const openDrafts: number = (useGetThreads(ISSUE_DRAFT_WORKSPACE).data ?? [])
    .filter((thread: Thread) => thread.turns.length > 0 && thread.issue === undefined).length;
  const menu: readonly SubMenuItem[] = [
    { to: ISSUES_PATH, label: "목록" },
    { to: "/issues/flow", label: "흐름" },
    { to: "/issues/person", label: "사람 확인 필요" },
    { to: DRAFTS_PATH, label: openDrafts === 0 ? "초안 대화" : `초안 대화 ${openDrafts}` },
  ];
  return (
    <>
      <PageHeader title="이슈" description="claude 라벨이 붙은 이슈 목록이에요. 단계별로 나눠 보고 새 이슈를 맡길 수 있어요.">
        <Link className="button" data-variant="primary" to={NEW_ISSUE_PATH}>새 이슈</Link>
      </PageHeader>
      <SubMenu items={menu} />
      <Outlet />
    </>
  );
}
