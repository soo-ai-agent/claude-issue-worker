import { Link } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import { getIssuePath } from "@/config/paths";
import { LastRunParts } from "@/features/dashboard/components/last-run-parts";
import { useNowBar } from "@/features/dashboard/hooks/use-now-bar";
import styles from "./now-bar.module.css";

export function NowBar() {
  const view = useNowBar();
  if (view.lines.length === 0) {
    return null;
  }
  return (
    <section className={styles.bar} aria-label="지금" aria-live="polite">
      <strong className={styles.title}>지금</strong>
      <ul className={styles.lines}>
        {view.lines.map((line) => (
          <li key={line.issueNumber ?? "idle"} className={styles.line}>
            <StatusBadge tone={line.tone} label={line.label} />
            {line.issueNumber === null ? (
              <span>
                {line.text}
                {line.lastRunTexts === null ? null : (
                  <>
                    {" "}
                    마지막 Claude 실행: <LastRunParts parts={line.lastRunTexts} />
                  </>
                )}
              </span>
            ) : (
              <Link to={getIssuePath(line.issueNumber, "overview")}>{line.text}</Link>
            )}
          </li>
        ))}
        {view.moreCount > 0 ? (
          <li className={styles.more}>그 밖에 {view.moreCount}개 더 있어요.</li>
        ) : null}
      </ul>
    </section>
  );
}
