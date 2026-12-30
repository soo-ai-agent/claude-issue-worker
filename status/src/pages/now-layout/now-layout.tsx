import { useQuery } from "@tanstack/react-query";
import { Link, Outlet, useLocation } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import {
  DRAFTS_PATH,
  HOME_PATH,
  ISSUES_FLOW_PATH,
  ISSUES_PATH,
  ISSUES_PERSON_PATH,
  getIssuePath,
} from "@/config/paths";
import styles from "@/features/dashboard/components/now-bar.module.css";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { Stage } from "@/features/dashboard/types";
import { type NowLine, makeNowLine } from "@/features/dashboard/utils/now";
import { makePersonTodoItems } from "@/features/dashboard/utils/person-guides";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";

// 이슈 하나를 보는 화면의 주소. 예: /issues/31/overview
const ONE_ISSUE_PATH = /^\/issues\/\d+(\/|$)/;
// 「이슈」의 탭 화면(목록, 단계별 흐름, 내가 할 일, 초안 대화). 탭마다 띠가 있다 없다 하면 탭 줄이 오르내린다
const ISSUE_TAB_PATHS = [ISSUES_PATH, ISSUES_FLOW_PATH, ISSUES_PERSON_PATH, DRAFTS_PATH];

export function NowLayout() {
  const { pathname } = useLocation();
  const isHome = pathname === HOME_PATH;
  const isOneIssue = ONE_ISSUE_PATH.test(pathname);
  // 단계별 흐름은 /issues/flow/test 처럼 단계가 뒤에 붙기도 한다
  const isIssueTab =
    ISSUE_TAB_PATHS.includes(pathname) || pathname.startsWith(`${ISSUES_FLOW_PATH}/`);
  return (
    <>
      {!isHome && !isOneIssue && !isIssueTab && <NowBar />}
      <Outlet />
    </>
  );
}

// 화면마다 맨 위에 붙는 「지금」 띠. 가장 급한 이슈 한 줄만 보이고 나머지는 링크로 보낸다.
// 홈과 「이슈」의 탭 화면은 같은 이슈를 더 자세히 보여 주므로 붙이지 않는다.
// 이슈 화면도 맨 위에서 그 이슈의 지금을 더 자세히 보여 주므로 붙이지 않는다
function NowBar() {
  const boardQuery = useQuery(boardOptions());
  const personGuides = usePersonGuides();
  if (!boardQuery.isSuccess) {
    return null;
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
        {/* 열린 이슈가 하나면 위의 한 줄이 전부라 링크를 두지 않는다 */}
        {openCards.length > 1 && (
          <div className={styles.more}>
            {todoCount > 0 && (
              <>
                <Link to={ISSUES_PERSON_PATH}>내가 할 일 {todoCount}개</Link> ·{" "}
              </>
            )}
            <Link to={ISSUES_PATH}>열린 이슈 {openCards.length}개 모두 보기</Link>
          </div>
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
      {line.lastRunTexts !== null && (
        <>
          {" "}
          마지막 Claude 실행: <LastRunParts parts={line.lastRunTexts} />
        </>
      )}
    </span>
  );
}

// 마지막 실행을 가운뎃점으로 이어 적는다. 예: 리뷰어 · PR #4 · 성공 · 5분 전
function LastRunParts({ parts }: { parts: string[] }) {
  return parts.map((part, index) => (
    <span key={part}>
      {index > 0 && " · "}
      <span className="data">{part}</span>
    </span>
  ));
}
