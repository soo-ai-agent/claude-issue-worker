import type { JSX } from "react";
import { Link } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import { issuePath } from "@/config/paths";
import { LastRunParts } from "@/features/dashboard/components/last-run-parts";
import { type NowBarView, useNowBar } from "@/features/dashboard/hooks/use-now-bar";
import type { NowLine } from "@/features/dashboard/utils/now";
import styles from "./now-bar.module.css";

/** 홈 밖의 모든 화면 위에 엔진이 지금 무엇을 하는지 보여 줘요. 보드를 못 읽으면(토큰 없음 등) 그리지 않아요. */
export function NowBar(): JSX.Element {
  const view: NowBarView = useNowBar();
  if (view.lines.length === 0) {
    return <></>;
  }
  return (
    <section className={styles.bar} aria-label="지금" aria-live="polite">
      <strong className={styles.title}>지금</strong>
      <ul className={styles.lines}>
        {view.lines.map((line: NowLine): JSX.Element => (
          <li key={line.issueNumber ?? "idle"} className={styles.line}>
            <StatusBadge tone={line.tone} label={line.label} />
            {line.issueNumber === null
              ? (
                <span>
                  {line.text}
                  {line.lastRun === null ? null : <> 마지막 Claude 실행: <LastRunParts parts={line.lastRun} /></>}
                </span>
              )
              : <Link to={issuePath(line.issueNumber, "overview")}>{line.text}</Link>}
          </li>
        ))}
        {view.moreCount > 0 ? <li className={styles.more}>그 밖에 {view.moreCount}개 더 있어요.</li> : null}
      </ul>
    </section>
  );
}
