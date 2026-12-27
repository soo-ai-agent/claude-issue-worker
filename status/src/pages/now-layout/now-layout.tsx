import { useQuery } from "@tanstack/react-query";
import { Link, Outlet, useLocation } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import { HOME_PATH, getIssuePath } from "@/config/paths";
import { LastRunParts } from "@/features/dashboard/components/last-run-parts";
import styles from "@/features/dashboard/components/now-bar.module.css";
import { usePersonGuides } from "@/features/dashboard/hooks/use-person-guides";
import { type NowLine, makeNowLines } from "@/features/dashboard/utils/now";
import { makeIssueCards } from "@/features/dashboard/utils/stage";
import { boardOptions } from "@/lib/github/board";

const MAX_LINES = 3;

export function NowLayout() {
  const isHome = useLocation().pathname === HOME_PATH;
  return (
    <>
      {!isHome && <NowBar />}
      <Outlet />
    </>
  );
}

// 화면마다 맨 위에 붙는 「지금」 띠. 홈은 같은 내용을 더 자세히 보여 주므로 붙이지 않는다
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
  const lines = makeNowLines(makeIssueCards(boardQuery.data), boardQuery.data.runs, sentences);
  const moreCount = lines.length - MAX_LINES;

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
        {moreCount > 0 && <li className={styles.more}>그 밖에 {moreCount}개 더 있어요.</li>}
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
