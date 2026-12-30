import { useQuery } from "@tanstack/react-query";
import { Link, Outlet, useLocation } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import { HOME_PATH, ISSUES_PATH, ISSUES_PERSON_PATH, getIssuePath } from "@/config/paths";
import { LastRunParts } from "@/features/dashboard/components/last-run-parts";
import styles from "@/features/dashboard/components/now-bar.module.css";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { Stage } from "@/features/dashboard/types";
import { type NowLine, makeNowLine } from "@/features/dashboard/utils/now";
import { getCardsNeedingPerson, makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";

// 이슈 하나를 보는 화면의 주소. 예: /issues/31/overview
const ONE_ISSUE_PATH = /^\/issues\/\d+(\/|$)/;

export function NowLayout() {
  const { pathname } = useLocation();
  const isHome = pathname === HOME_PATH;
  const isOneIssue = ONE_ISSUE_PATH.test(pathname);
  return (
    <>
      {!isHome && !isOneIssue && <NowBar />}
      <Outlet />
    </>
  );
}

// 화면마다 맨 위에 붙는 「지금」 띠. 가장 급한 이슈 한 줄만 보이고 나머지는 링크로 보낸다.
// 홈은 같은 내용을 더 자세히 보여 주므로 붙이지 않는다.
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
  const todoCount = getCardsNeedingPerson(cards).length;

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
