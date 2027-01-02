import type { JSX } from "react";
import type { Board, Thread } from "@/types/shared";
import type { WorkflowRun } from "@/types/github";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Link, Outlet } from "react-router";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu } from "@/components/layouts/sub-menu";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { useGetDraftThreads } from "@/features/dashboard/hooks/use-get-draft-threads";
import { Stage, type IssueCard } from "@/features/dashboard/types";
import { DraftFilter, filterDrafts, makeDraftSummaries, type DraftSummary } from "@/features/dashboard/utils/draft-threads";
import { makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";
import { workspaceRunsOptions } from "@/lib/github/workspace";

export function IssuesLayout(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useQuery(boardOptions());
  const threadsQuery: UseQueryResult<Thread[], Error> = useGetDraftThreads();
  const runsQuery: UseQueryResult<WorkflowRun[], Error> = useQuery(workspaceRunsOptions());
  const personGuides: Map<number, PersonGuideWithReason> = usePersonGuides();

  const cards: IssueCard[] = boardQuery.data === undefined ? [] : makeIssueCards(boardQuery.data);
  const todoCount: number = makePersonTodoItems(cards, personGuides).length;
  const allDrafts: DraftSummary[] = makeDraftSummaries(threadsQuery.data ?? [], runsQuery.data ?? [], Date.now());
  const openDrafts: DraftSummary[] = filterDrafts(allDrafts, DraftFilter.OPEN);

  return (
    <>
      <PageHeader title="이슈" description={boardQuery.data === undefined ? "Claude 에게 맡긴 이슈예요." : makeCountText(cards)}>
        <Link className="button" data-variant="primary" to="/issues/new">
          새 이슈
        </Link>
      </PageHeader>
      <SubMenu
        items={[
          { to: "/issues", label: "목록" },
          {
            to: "/issues/flow",
            label: "단계별 흐름",
            isActive: (pathname: string): boolean => pathname.startsWith("/issues/flow"),
          },
          { to: "/issues/person", label: addCount("내가 할 일", todoCount) },
          { to: "/issues/drafts", label: addCount("초안 대화", openDrafts.length) },
        ]}
      />
      <Outlet />
    </>
  );
}

function makeCountText(cards: readonly IssueCard[]): string {
  const closedCount: number = cards.filter((card: IssueCard): boolean => card.state.stage === Stage.CLOSED).length;
  return `열린 이슈 ${cards.length - closedCount}개, 닫힌 이슈 ${closedCount}개예요.`;
}

function addCount(label: string, count: number): string {
  return count === 0 ? label : `${label} ${count}`;
}
