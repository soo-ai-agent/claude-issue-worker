import type { JSX } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import { REPOSITORY } from "@/config/dashboard";
import { useGetJobUrl } from "@/features/tests/hooks/use-get-job-url";
import type { TestRow } from "@/features/tests/types/test-row";
import { makeDurationText } from "@/features/tests/utils/tests";
import { type RunStatus, getRunStatus } from "@/utils/run-status";
import styles from "./tests.module.css";

export function RunningTest({ row, now }: { readonly row: TestRow; readonly now: number }): JSX.Element {
  const jobUrl: string | undefined = useGetJobUrl(row.run.status === "in_progress" ? row.run.id : null);
  const status: RunStatus = getRunStatus(row.run);
  return (
    <li className={styles.runningLine}>
      <StatusBadge tone={status.tone} label={status.label} />
      {row.pr === null
        ? <span className="data">{row.run.display_title}</span>
        : <a href={`https://github.com/${REPOSITORY}/pull/${row.pr}`} target="_blank" rel="noopener noreferrer">PR #{row.pr}</a>}
      <span className={styles.muted}><span className="data-muted">{makeDurationText(row.run, now)}</span>째</span>
      <a href={jobUrl ?? row.run.html_url} target="_blank" rel="noopener noreferrer">실시간 로그 보기(새 탭)</a>
    </li>
  );
}
