import type { JSX } from "react";
import type { Board } from "@/types/board";
import type { Thread } from "@/types/thread";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { type UseQueryResult } from "@tanstack/react-query";
import { Outlet } from "react-router";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu } from "@/components/layouts/sub-menu";
import { DRAFTS_PATH, ISSUES_FLOW_PATH, ISSUES_PATH, ISSUES_PERSON_PATH, NEW_ISSUE_PATH } from "@/config/paths";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { useGetDraftThreads } from "@/features/dashboard/hooks/use-get-draft-threads";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { Stage } from "@/features/dashboard/types/stage";
import { DraftFilter, filterDrafts, makeDraftSummaries, type DraftSummary } from "@/features/dashboard/utils/draft-threads";
import { makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { PageContainer } from "@/components/layouts/page-container";
import { ButtonLink } from "@/components/ui/button-link";
import { useGetWorkspaceRuns } from "@/hooks/use-get-workspace-runs";
import { useGetBoard } from "@/hooks/use-get-board";

export function IssuesLayout(): JSX.Element {
  return (
    <PageContainer>
      <IssuesLayoutContent />
    </PageContainer>
  );
}

function IssuesLayoutContent(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const threadsQuery: UseQueryResult<Thread[], Error> = useGetDraftThreads();
  const runsQuery: UseQueryResult<WorkflowRun[], Error> = useGetWorkspaceRuns();
  const personGuides: Map<number, PersonGuideWithReason> = usePersonGuides();

  let summary: string = "Claude 에게 맡긴 이슈예요.";
  let todoCount: number = 0;
  if (boardQuery.data !== undefined) {
    const cards: IssueCard[] = makeIssueCards(boardQuery.data);
    const closedCount: number = cards.filter((card: IssueCard): boolean => card.state.stage === Stage.CLOSED).length;
    summary = `열린 이슈 ${cards.length - closedCount}개, 닫힌 이슈 ${closedCount}개예요.`;
    todoCount = makePersonTodoItems(cards, personGuides).length;
  }
  const allDrafts: DraftSummary[] = makeDraftSummaries(threadsQuery.data ?? [], runsQuery.data ?? [], Date.now());
  const openDrafts: DraftSummary[] = filterDrafts(allDrafts, DraftFilter.OPEN);

  return (
    <>
      <PageHeader title="이슈" description={summary}>
        <ButtonLink data-variant="primary" to={NEW_ISSUE_PATH}>
          새 이슈
        </ButtonLink>
      </PageHeader>
      <SubMenu
        items={[
          { to: ISSUES_PATH, label: "목록" },
          {
            to: ISSUES_FLOW_PATH,
            label: "단계별 흐름",
            isActive: (pathname: string): boolean => pathname.startsWith(ISSUES_FLOW_PATH),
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
