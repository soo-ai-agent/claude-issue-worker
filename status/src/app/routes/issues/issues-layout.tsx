import type { JSX } from "react";
import { Link, Outlet } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import {
  DRAFTS_PATH, ISSUE_DRAFT_WORKSPACE, ISSUES_FLOW_PATH, ISSUES_PATH, ISSUES_PERSON_PATH, NEW_ISSUE_PATH,
} from "@/config/dashboard";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { type IssueCard, Stage } from "@/features/dashboard/types/stage";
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
  const cards: IssueCard[] = board === undefined ? [] : createCards(board);
  const people: number = personItems(cards).length;
  const openCount: number = cards.filter((card: IssueCard) => card.state.stage !== Stage.CLOSED).length;
  // 열자마자 현황을 알게 열린/닫힌 수로 한 문장을 쓴다. 사람 확인 수는 탭에 있어 있다는 것만 알린다
  const summary: string = board === undefined
    ? "claude 라벨이 붙은 이슈를 모아 봐요."
    : `열린 이슈 ${openCount}개, 닫힌 이슈 ${cards.length - openCount}개예요.${people > 0 ? " 사람 확인을 기다리는 이슈가 있어요." : ""}`;
  const menu: readonly SubMenuItem[] = [
    { to: ISSUES_PATH, label: "목록" },
    // 단계 하나를 보는 화면(/issues/flow/<단계>)도 이 탭 아래다
    { to: ISSUES_FLOW_PATH, label: "단계별 흐름", isActive: (pathname: string): boolean => pathname.startsWith(ISSUES_FLOW_PATH) },
    { to: ISSUES_PERSON_PATH, label: withCount("사람 확인 필요", people) },
    { to: DRAFTS_PATH, label: withCount("초안 대화", openDrafts) },
  ];
  return (
    <>
      <PageHeader
        title="이슈"
        description={summary}
      >
        <Link className="button" data-variant="primary" to={NEW_ISSUE_PATH}>새 이슈</Link>
      </PageHeader>
      <SubMenu items={menu} />
      <Outlet />
    </>
  );
}
