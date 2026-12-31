import type { JSX } from "react";
import type { Board } from "@/types/board";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { type UseQueryResult } from "@tanstack/react-query";
import { Link, Outlet, useLocation } from "react-router";

import { PageContainer } from "@/components/layouts/page-container";
import { StatusBadge } from "@/components/ui/status-badge";
import { DRAFTS_PATH, FILES_PATH, HOME_PATH, ISSUES_FLOW_PATH, ISSUES_PATH, ISSUES_PERSON_PATH, getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/now-bar.module.css";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import type { IssueCard } from "@/features/dashboard/types/issue-card";
import { Stage } from "@/features/dashboard/types/stage";
import { type NowLine, makeNowLine } from "@/features/dashboard/utils/now";
import { makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import baseStyles from "@/components/ui/base.module.css";
import { useGetBoard } from "@/hooks/use-get-board";

// 예: /issues/31/overview
const ONE_ISSUE_PATH: RegExp = /^\/issues\/\d+(\/|$)/;
const ISSUE_TAB_PATHS: string[] = [ISSUES_PATH, ISSUES_FLOW_PATH, ISSUES_PERSON_PATH, DRAFTS_PATH];

export function NowLayout(): JSX.Element {
  const { pathname } = useLocation();
  const isHome: boolean = pathname === HOME_PATH;
  const isOneIssue: boolean = ONE_ISSUE_PATH.test(pathname);
  const isIssueTab: boolean = ISSUE_TAB_PATHS.includes(pathname) || pathname.startsWith(`${ISSUES_FLOW_PATH}/`);
  return (
    <>
      {!isHome && !isOneIssue && !isIssueTab ? (
        <PageContainer isFullWidth={pathname === FILES_PATH}>
          <NowBar />
        </PageContainer>
      ) : (
        <></>
      )}
      <Outlet />
    </>
  );
}

function NowBar(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const personGuides: Map<number, PersonGuideWithReason> = usePersonGuides();
  if (boardQuery.data === undefined) {
    return <></>;
  }

  const cards: IssueCard[] = makeIssueCards(boardQuery.data);
  const openCards: IssueCard[] = cards.filter((card: IssueCard): boolean => card.state.stage !== Stage.CLOSED);
  const line: NowLine = makeNowLine(openCards, boardQuery.data.runs, personGuides);
  const todoCount: number = makePersonTodoItems(cards, personGuides).length;

  return (
    <section className={styles.bar} aria-label="지금" aria-live="polite">
      <strong className={styles.title}>지금</strong>
      <div className={styles.lines}>
        <div className={styles.line}>
          <StatusBadge tone={line.tone} label={line.label} />
          <NowText line={line} />
        </div>
        {openCards.length > 1 ? (
          <div className={styles.more}>
            {todoCount > 0 ? (
              <>
                <Link to={ISSUES_PERSON_PATH}>내가 할 일 {todoCount}개</Link> ·{" "}
              </>
            ) : (
              <></>
            )}
            <Link to={ISSUES_PATH}>열린 이슈 {openCards.length}개 모두 보기</Link>
          </div>
        ) : (
          <></>
        )}
      </div>
    </section>
  );
}

function NowText({ line }: { line: NowLine }): JSX.Element {
  if (line.issueNumber !== null) {
    return <Link to={getIssuePath(line.issueNumber, "overview")}>{line.text}</Link>;
  }
  return (
    <span>
      {line.text}
      {line.lastRunTexts !== null ? (
        <>
          {" "}
          마지막 Claude 실행: <LastRunParts parts={line.lastRunTexts} />
        </>
      ) : (
        <></>
      )}
    </span>
  );
}

function LastRunParts({ parts }: { parts: string[] }): JSX.Element[] {
  return parts.map(
    (part: string, index: number): JSX.Element => (
      <span key={part}>
        {index > 0 && " · "}
        <span className={baseStyles.data}>{part}</span>
      </span>
    ),
  );
}
