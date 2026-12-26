import type { JSX } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { TESTS_PATH } from "@/config/paths";
import type { TestRow } from "@/features/tests/types/test-row";
import { TestVerdict } from "@/features/tests/types/test-verdict";
import { VERDICT_HINT, VERDICT_TEXT, VERDICT_TONE, durationText } from "@/features/tests/utils/tests";
import { type RunStatus, statusOfRun } from "@/utils/run-status";
import { fullTimeText, shortTimeText } from "@/utils/time";
import table from "@/components/ui/data-table.module.css";
import styles from "./tests.module.css";

interface TestRunRowProps {
  readonly row: TestRow;
  readonly now: number;
  // 다시 돌리기나 취소 요청이 가는 중이면 버튼을 막는다
  readonly isChanging: boolean;
  readonly onRerun: (runId: number) => void;
  readonly onCancel: (runId: number) => void;
}

/** 실행 기록 표의 한 줄입니다. 끝난 실행은 다시 돌리고, 도는 실행은 취소해요. */
export function TestRunRow({ row, now, isChanging, onRerun, onCancel }: TestRunRowProps): JSX.Element {
  const status: RunStatus = statusOfRun(row.run);
  return (
    <tr>
      <td>{row.pr === null ? <NoValue /> : <span className={table.title}>PR #{row.pr}</span>}</td>
      <td>
        {status.isFinished
          ? (
            <>
              <div className={styles.verdict}>
                <StatusBadge tone={VERDICT_TONE[row.verdict]} label={VERDICT_TEXT[row.verdict]} />
                {row.pr !== null && row.verdict !== TestVerdict.NONE
                  ? <Link className={table.rowLink} to={`${TESTS_PATH}/reports?pr=${row.pr}`}>보고 보기</Link>
                  : <></>}
              </div>
              {row.verdict === TestVerdict.PASSED ? <></> : <small className={styles.verdictHint}>{VERDICT_HINT[row.verdict]}</small>}
            </>
          )
          : <NoValue />}
      </td>
      <td><StatusBadge tone={status.tone} label={status.label} /></td>
      <td className={table.meta}>
        <time dateTime={row.run.run_started_at} title={fullTimeText(row.run.run_started_at)}>{shortTimeText(row.run.run_started_at)}</time>
      </td>
      <td className={table.meta}>{durationText(row.run, now)}</td>
      <td>
        <div className={table.actions}>
          <a href={row.run.html_url} target="_blank" rel="noopener noreferrer">GitHub 에서 보기<span className="sr-only"> (새 탭)</span></a>
          {status.isFinished
            ? (
              <Button disabled={isChanging} onClick={(): void => onRerun(row.run.id)}>
                다시 돌리기
              </Button>
            )
            : <Button data-variant="danger" disabled={isChanging} onClick={(): void => onCancel(row.run.id)}>취소</Button>}
        </div>
      </td>
    </tr>
  );
}
