import { useQuery } from "@tanstack/react-query";
import { Link, Outlet } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu } from "@/components/layouts/sub-menu";
import {
  DRAFTS_PATH,
  ISSUES_FLOW_PATH,
  ISSUES_PATH,
  ISSUES_PERSON_PATH,
  NEW_ISSUE_PATH,
} from "@/config/paths";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { useGetDraftThreads } from "@/features/dashboard/hooks/use-get-draft-threads";
import { Stage } from "@/features/dashboard/types";
import {
  DraftFilter,
  filterDrafts,
  makeDraftSummaries,
} from "@/features/dashboard/utils/draft-threads";
import { makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";
import { workspaceRunsOptions } from "@/lib/github/workspace";

export function IssuesLayout() {
  const boardQuery = useQuery(boardOptions());
  const threadsQuery = useGetDraftThreads();
  const runsQuery = useQuery(workspaceRunsOptions());
  const personGuides = usePersonGuides();

  let summary = "Claude 에게 맡긴 이슈예요.";
  let todoCount = 0;
  if (boardQuery.data !== undefined) {
    const cards = makeIssueCards(boardQuery.data);
    const closedCount = cards.filter((card) => card.state.stage === Stage.CLOSED).length;
    summary = `열린 이슈 ${cards.length - closedCount}개, 닫힌 이슈 ${closedCount}개예요.`;
    todoCount = makePersonTodoItems(cards, personGuides).length;
  }
  const allDrafts = makeDraftSummaries(threadsQuery.data ?? [], runsQuery.data ?? [], Date.now());
  const openDrafts = filterDrafts(allDrafts, DraftFilter.OPEN);

  return (
    <>
      <PageHeader title="이슈" description={summary}>
        <Link className="button" data-variant="primary" to={NEW_ISSUE_PATH}>
          새 이슈
        </Link>
      </PageHeader>
      <SubMenu
        items={[
          { to: ISSUES_PATH, label: "목록" },
          {
            to: ISSUES_FLOW_PATH,
            label: "단계별 흐름",
            isActive: (pathname) => pathname.startsWith(ISSUES_FLOW_PATH),
          },
          { to: ISSUES_PERSON_PATH, label: addCount("내가 할 일", todoCount) },
          { to: DRAFTS_PATH, label: addCount("초안 대화", openDrafts.length) },
        ]}
      />
      <Outlet />
    </>
  );
}

function addCount(label: string, count: number): string {
  return count === 0 ? label : `${label} ${count}`;
}
