import type { JSX } from "react";
import type { Board } from "@/types/shared";
import type { PersonGuideWithReason } from "@/features/dashboard/utils/person";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Link, Outlet, useLocation, type Location } from "react-router";

import { StatusBadge } from "@/components/ui/status-badge";
import styles from "@/features/dashboard/components/now-bar.module.css";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { Stage, type IssueCard } from "@/features/dashboard/types";
import { type NowLine, makeNowLine } from "@/features/dashboard/utils/now";
import { makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";

// 예: /issues/31/overview
const ONE_ISSUE_PATH: RegExp = /^\/issues\/\d+(\/|$)/;
const ISSUE_TAB_PATHS: string[] = ["/issues", "/issues/flow", "/issues/person", "/issues/drafts"];

export function NowLayout(): JSX.Element {
  const { pathname }: Location = useLocation();
  const isHome: boolean = pathname === "/";
  const isOneIssue: boolean = ONE_ISSUE_PATH.test(pathname);
  const isIssueTab: boolean = ISSUE_TAB_PATHS.includes(pathname) || pathname.startsWith("/issues/flow/");
  return (
    <>
      {!isHome && !isOneIssue && !isIssueTab ? <NowBar /> : <></>}
      <Outlet />
    </>
  );
}

function NowBar(): JSX.Element {
  const boardQuery: UseQueryResult<Board, Error> = useQuery(boardOptions());
  const personGuides: Map<number, PersonGuideWithReason> = usePersonGuides();
  if (boardQuery.isPending || boardQuery.isLoadingError) {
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
                <Link to="/issues/person">내가 할 일 {todoCount}개</Link> ·{" "}
              </>
            ) : (
              <></>
            )}
            <Link to="/issues">열린 이슈 {openCards.length}개 모두 보기</Link>
          </div>
        ) : (
          <></>
        )}
      </div>
    </section>
  );
}

function NowText({ line }: { line: NowLine }): JSX.Element {
  if (line.path !== "") {
    return <Link to={line.path}>{line.text}</Link>;
  }
  return (
    <span>
      {line.text}
      {line.lastRunTexts.length > 0 ? (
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
        <span className="data">{part}</span>
      </span>
    ),
  );
}
