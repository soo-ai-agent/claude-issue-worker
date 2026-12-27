import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { TESTS_PATH } from "@/config/paths";
import type { TestRow } from "@/features/tests/types/test-row";
import { TestVerdict } from "@/features/tests/types/test-verdict";
import {
  VERDICT_HINT,
  VERDICT_TEXT,
  VERDICT_TONE,
  makeDurationText,
} from "@/features/tests/utils/tests";
import { getRunStatus } from "@/utils/run-status";
import { getFullTimeText, getShortTimeText } from "@/utils/time";
import table from "@/components/ui/data-table.module.css";
import styles from "./tests.module.css";

interface TestRunRowProps {
  row: TestRow;
  now: number;
  isChanging: boolean;
  onRerun: (runId: number) => void;
  onCancel: (runId: number) => void;
}

export function TestRunRow({ row, now, isChanging, onRerun, onCancel }: TestRunRowProps) {
  const status = getRunStatus(row.run);
  return (
    <tr>
      <td>{row.pr === null ? <NoValue /> : <span className={table.title}>PR #{row.pr}</span>}</td>
      <td>
        {status.isFinished ? (
          <>
            <div className={styles.verdict}>
              <StatusBadge tone={VERDICT_TONE[row.verdict]} label={VERDICT_TEXT[row.verdict]} />
              {row.pr !== null && row.verdict !== TestVerdict.NONE && (
                <Link className={table.rowLink} to={`${TESTS_PATH}/reports?pr=${row.pr}`}>
                  보고 보기
                </Link>
              )}
            </div>
            {row.verdict === TestVerdict.PASSED ? null : (
              <small className={styles.verdictHint}>{VERDICT_HINT[row.verdict]}</small>
            )}
          </>
        ) : (
          <NoValue />
        )}
      </td>
      <td>
        <StatusBadge tone={status.tone} label={status.label} />
      </td>
      <td className={table.meta}>
        <time dateTime={row.run.run_started_at} title={getFullTimeText(row.run.run_started_at)}>
          {getShortTimeText(row.run.run_started_at)}
        </time>
      </td>
      <td className={table.meta}>{makeDurationText(row.run, now)}</td>
      <td>
        <div className={table.actions}>
          <a href={row.run.html_url} target="_blank" rel="noopener noreferrer">
            GitHub 에서 보기<span className="sr-only"> (새 탭)</span>
          </a>
          {status.isFinished ? (
            <Button disabled={isChanging} onClick={() => onRerun(row.run.id)}>
              다시 돌리기
            </Button>
          ) : (
            <Button
              data-variant="danger"
              disabled={isChanging}
              onClick={() => onCancel(row.run.id)}
            >
              취소
            </Button>
          )}
        </div>
      </td>
    </tr>
  );
}
