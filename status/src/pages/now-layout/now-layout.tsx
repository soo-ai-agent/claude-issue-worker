import { useQuery } from "@tanstack/react-query";
import { Link, Outlet, useLocation } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import { DRAFTS_PATH, HOME_PATH, ISSUES_FLOW_PATH, ISSUES_PATH, ISSUES_PERSON_PATH, getIssuePath } from "@/config/paths";
import styles from "@/features/dashboard/components/now-bar.module.css";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { Stage } from "@/features/dashboard/types";
import { type NowLine, makeNowLine } from "@/features/dashboard/utils/now";
import { makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";

// 예: /issues/31/overview
const ONE_ISSUE_PATH = /^\/issues\/\d+(\/|$)/;
const ISSUE_TAB_PATHS = [ISSUES_PATH, ISSUES_FLOW_PATH, ISSUES_PERSON_PATH, DRAFTS_PATH];

export function NowLayout() {
  const { pathname } = useLocation();
  const isHome = pathname === HOME_PATH;
  const isOneIssue = ONE_ISSUE_PATH.test(pathname);
  const isIssueTab = ISSUE_TAB_PATHS.includes(pathname) || pathname.startsWith(`${ISSUES_FLOW_PATH}/`);
  return (
    <>
      {!isHome && !isOneIssue && !isIssueTab ? <NowBar /> : <></>}
      <Outlet />
    </>
  );
}

function NowBar() {
  const boardQuery = useQuery(boardOptions());
  const personGuides = usePersonGuides();
  if (boardQuery.data === undefined) {
    return <></>;
  }

  const cards = makeIssueCards(boardQuery.data);
  const openCards = cards.filter((card) => card.state.stage !== Stage.CLOSED);
  const line = makeNowLine(openCards, boardQuery.data.runs, personGuides);
  const todoCount = makePersonTodoItems(cards, personGuides).length;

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

function NowText({ line }: { line: NowLine }) {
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

function LastRunParts({ parts }: { parts: string[] }) {
  return parts.map((part, index) => (
    <span key={part}>
      {index > 0 && " · "}
      <span className="data">{part}</span>
    </span>
  ));
}
