import { useQuery } from "@tanstack/react-query";
import { Link, Outlet, useLocation } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import { HOME_PATH, ISSUES_PATH, ISSUES_PERSON_PATH, getIssuePath } from "@/config/paths";
import { LastRunParts } from "@/features/dashboard/components/last-run-parts";
import styles from "@/features/dashboard/components/now-bar.module.css";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { type NowLine, makeNowLines } from "@/features/dashboard/utils/now";
import { getCardsNeedingPerson, makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";

const MAX_LINES = 3;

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

// 화면마다 맨 위에 붙는 「지금」 띠. 홈은 같은 내용을 더 자세히 보여 주므로 붙이지 않는다.
// 이슈 화면도 맨 위에서 그 이슈의 지금을 더 자세히 보여 주므로 붙이지 않는다
function NowBar() {
  const boardQuery = useQuery(boardOptions());
  const personGuides = usePersonGuides();
  if (!boardQuery.isSuccess) {
    return null;
  }

  // 사람이 봐야 하는 이슈는 코멘트에서 읽은 까닭을 보여 준다
  const sentences = new Map<number, string>();
  for (const [issueNumber, person] of personGuides) {
    sentences.set(issueNumber, person.guide.whatHappened);
  }
  const cards = makeIssueCards(boardQuery.data);
  const lines = makeNowLines(cards, boardQuery.data.runs, sentences);
  const todoCount = getCardsNeedingPerson(cards).length;
  // 줄이 둘 이상이면 줄마다 열린 이슈 하나다. 열린 이슈가 없을 때만 「쉬는 중」 한 줄이 온다
  const hasManyIssues = lines.length > 1;
  const isAllShownWhenWide = lines.length <= MAX_LINES;

  return (
    <section className={styles.bar} aria-label="지금" aria-live="polite">
      <strong className={styles.title}>지금</strong>
      <ul className={styles.lines}>
        {lines.slice(0, MAX_LINES).map((line) => (
          <li key={line.issueNumber ?? "idle"} className={styles.line}>
            <StatusBadge tone={line.tone} label={line.label} />
            <NowText line={line} />
          </li>
        ))}
        {hasManyIssues && (
          // 좁은 화면은 첫 줄만 보여 주므로, 줄이 다 보이는 넓은 화면에서만 CSS 로 감춘다
          <li className={styles.more} data-wide-hidden={isAllShownWhenWide ? "" : undefined}>
            {todoCount > 0 && (
              <>
                <Link to={ISSUES_PERSON_PATH}>내가 할 일 {todoCount}개</Link> ·{" "}
              </>
            )}
            <Link to={ISSUES_PATH}>열린 이슈 {lines.length}개 모두 보기</Link>
          </li>
        )}
      </ul>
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
