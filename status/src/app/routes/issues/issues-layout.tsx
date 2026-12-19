import type { JSX } from "react";
import { Link, Outlet } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import {
  DRAFTS_PATH, ISSUE_DRAFT_WORKSPACE, ISSUES_FLOW_PATH, ISSUES_PATH, ISSUES_PERSON_PATH, NEW_ISSUE_PATH,
} from "@/config/dashboard";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { createCards, personItems } from "@/features/dashboard/utils/stage";
import { useGetThreads } from "@/features/workspace/hooks/use-get-threads";
import type { Thread } from "@/features/workspace/types/workspace";
import type { Board } from "@/types/dashboard";

/** 탭 글자 뒤에 개수를 붙입니다. 0 이면 붙이지 않아 조용히 둡니다. */
function withCount(label: string, count: number): string {
  return count === 0 ? label : `${label} ${count}`;
}

export function IssuesLayout(): JSX.Element {
  // 아직 이슈로 만들지 않은 초안 대화 수를 탭에 보여 이어 할 대화가 있다는 것을 알린다
  const openDrafts: number = (useGetThreads(ISSUE_DRAFT_WORKSPACE).data ?? [])
    .filter((thread: Thread) => thread.turns.length > 0 && thread.issue === undefined).length;
  // 사람이 봐야 하는 이슈 수도 탭에 보여, 다른 탭을 보다가도 놓치지 않게 한다. 보드를 못 읽으면 0 으로 둔다
  const board: Board | undefined = useGetBoard().data;
  const people: number = board === undefined ? 0 : personItems(createCards(board)).length;
  const menu: readonly SubMenuItem[] = [
    { to: ISSUES_PATH, label: "목록" },
    { to: ISSUES_FLOW_PATH, label: "단계별 흐름" },
    { to: ISSUES_PERSON_PATH, label: withCount("사람 확인 필요", people) },
    { to: DRAFTS_PATH, label: withCount("초안 대화", openDrafts) },
  ];
  return (
    <>
      <PageHeader
        title="이슈"
        description="claude 라벨이 붙은 이슈를 모아 봐요. 탭에서 목록, 단계별 흐름, 사람 확인이 필요한 이슈, 아직 맡기지 않은 초안 대화를 골라 보세요."
      >
        <Link className="button" data-variant="primary" to={NEW_ISSUE_PATH}>새 이슈</Link>
      </PageHeader>
      <SubMenu items={menu} />
      <Outlet />
    </>
  );
}
