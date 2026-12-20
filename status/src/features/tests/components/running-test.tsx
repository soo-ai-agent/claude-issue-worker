import type { JSX } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import { REPOSITORY } from "@/config/dashboard";
import { useGetJobUrl } from "@/features/dashboard/hooks/use-get-job-url";
import type { TestRow } from "@/features/tests/types/tests";
import { durationText } from "@/features/tests/utils/tests";
import { type RunStatus, statusOfRun } from "@/features/dashboard/utils/status-tone";
import styles from "@styles/app/routes/tests/tests.module.css";

/** 도는 테스트 한 줄입니다. 한 줄씩 바로 보려면 GitHub Actions 잡 로그를 열어요. */
export function RunningTest({ row, now }: { readonly row: TestRow; readonly now: number }): JSX.Element {
  const jobUrl: string | undefined = useGetJobUrl(row.run.status === "in_progress" ? row.run.id : null);
  const status: RunStatus = statusOfRun(row.run);
  return (
    <li className={styles.runningLine}>
      <StatusBadge tone={status.tone} label={status.label} />
      {row.pr === null
        ? <span className="data">{row.run.display_title}</span>
        : <a href={`https://github.com/${REPOSITORY}/pull/${row.pr}`} target="_blank" rel="noopener noreferrer">PR #{row.pr}</a>}
      <span className={styles.muted}><span className="data-muted">{durationText(row.run, now)}</span>째</span>
      <a href={jobUrl ?? row.run.html_url} target="_blank" rel="noopener noreferrer">실시간 로그 보기(새 탭)</a>
    </li>
  );
}
