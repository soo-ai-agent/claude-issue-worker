// 실행을 날짜로 묶어 보여 주는 표. 한 줄이 실행 한 번이다
import { Link, useLocation } from "react-router-dom";

import { Button } from "@/components/ui/button";
import tableStyles from "@/components/ui/data-table.module.css";
import { NoValue } from "@/components/ui/no-value";
import { getRunUrl } from "@/config/dashboard";
import { getLogPath } from "@/config/paths";
import styles from "@/features/logs/components/logs.module.css";
import { getRoleName } from "@/features/logs/utils/role-name";
import { isChangeableRun, isUnreadRow } from "@/features/logs/utils/rows";
import { getRunKey } from "@/utils/log-file";
import { getRunStatus } from "@/utils/run-status";
import { getClockText, getFullTimeText } from "@/utils/time";
import listStyles from "./log-list.module.css";
import { LogResultCell } from "./log-result-cell";
import { LogTargetCell } from "./log-target-cell";
import { RunBadge } from "./run-badge";
import type { LogListItem, LogRow, RunChange } from "@/features/logs/types";
import type { LogFile } from "@/types/shared";

// 머리글의 칸 수와 같아야 한다
const COLUMN_COUNT = 6;

interface LogListDay {
  label: string;
  items: LogListItem[];
}

interface LogTableProps {
  days: LogListDay[];
  isCut: boolean;
  unreadCount: number;
  emptyText: string;
  isChanging: boolean;
  onChangeRun: (change: RunChange) => void;
  onReadMore: () => void;
}

export function LogTable({
  days,
  isCut,
  unreadCount,
  emptyText,
  isChanging,
  onChangeRun,
  onReadMore,
}: LogTableProps) {
  return (
    <div className={tableStyles.scroll}>
      {isCut && <p className={styles.truncated}>로그가 너무 많아 오래된 것은 빠졌을 수 있어요.</p>}
      <table className={tableStyles.table} aria-label="실행과 로그">
        <thead>
          <tr>
            <th scope="col">시각</th>
            <th scope="col">역할</th>
            <th scope="col">대상</th>
            <th scope="col">실행</th>
            <th scope="col">한 일</th>
            <th scope="col">
              <span className="sr-only">동작</span>
            </th>
          </tr>
        </thead>
        {days.map((day) => (
          <DayRows key={day.label} day={day} isChanging={isChanging} onChangeRun={onChangeRun} />
        ))}
      </table>
      {unreadCount > 0 && (
        <p className={`${styles.note} ${listStyles.more}`}>
          오래된 로그 <span className="data">{unreadCount}</span>개는 한 일을 아직 읽지 않았어요.{" "}
          <Button onClick={onReadMore}>더 읽기</Button>
        </p>
      )}
      {days.length === 0 && (
        <div className={tableStyles.empty}>
          <p>{emptyText}</p>
        </div>
      )}
    </div>
  );
}

interface DayRowsProps {
  day: LogListDay;
  isChanging: boolean;
  onChangeRun: (change: RunChange) => void;
}

function DayRows({ day, isChanging, onChangeRun }: DayRowsProps) {
  // 시각, 상태, 대상을 하나도 모르는 줄은 아래에 접어 둔다
  const unreadRows = day.items.map((item) => item.row).filter(isUnreadRow);
  const shownItems = day.items.filter((item) => !isUnreadRow(item.row));
  return (
    <tbody>
      <tr className={listStyles.day}>
        <th scope="colgroup" colSpan={COLUMN_COUNT}>
          {day.label}
        </th>
      </tr>
      {shownItems.map((item) => (
        <RunRow key={item.row.key} item={item} isChanging={isChanging} onChangeRun={onChangeRun} />
      ))}
      {unreadRows.length > 0 && <UnreadRows rows={unreadRows} />}
    </tbody>
  );
}

interface RunRowProps {
  item: LogListItem;
  isChanging: boolean;
  onChangeRun: (change: RunChange) => void;
}

function RunRow({ item, isChanging, onChangeRun }: RunRowProps) {
  const { row } = item;
  return (
    <tr>
      <td className={tableStyles.meta}>
        {row.started === null ? (
          <NoValue />
        ) : (
          <time dateTime={row.started} title={getFullTimeText(row.started)}>
            {getClockText(row.started)}
          </time>
        )}
      </td>
      <td>
        <RoleText row={row} />
      </td>
      <td>
        <LogTargetCell item={item} />
      </td>
      <td>{row.state === null ? <NoValue /> : <RunBadge run={row.state} />}</td>
      <td>
        <LogResultCell item={item} />
      </td>
      <td className={listStyles.stick}>
        <div className={tableStyles.actions}>
          <LogLinks row={row} />
          <ChangeRunButton row={row} isChanging={isChanging} onChangeRun={onChangeRun} />
        </div>
      </td>
    </tr>
  );
}

function RoleText({ row }: { row: LogRow }) {
  if (row.isPeriodic) {
    return <span className={listStyles.ink}>주기 점검</span>;
  }
  const attempt = row.files.length === 0 ? 1 : row.files[0].attempt;
  return (
    <>
      <span className={listStyles.ink}>{getRoleName(row.role)}</span>
      {attempt > 1 && <span className="data-muted"> · {attempt}번째 시도</span>}
    </>
  );
}

// 로그가 없으면 GitHub 의 실행 화면으로 보낸다
function LogLinks({ row }: { row: LogRow }) {
  const { search } = useLocation();
  if (row.files.length === 0) {
    return (
      <a
        href={getRunUrl(row.runId)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${getRoleName(row.role)} ${row.runId} GitHub Actions 에서 보기(새 탭)`}
      >
        GitHub
      </a>
    );
  }
  return row.files.map((file) => (
    <Link
      key={file.role}
      to={getLogLink(file, search)}
      aria-label={`${getRoleName(file.role)} ${file.runId} 로그 보기`}
    >
      {row.isPeriodic ? getRoleName(file.role) : "로그"}
    </Link>
  ));
}

// 로그 화면의 ← 가 지금 거른 목록으로 돌아오게 거른 조건을 주소에 싣는다. 새 탭으로 열어도 남는다.
// 예: /logs/work/7-1?back=%3Ftarget%3Dissue%252317
function getLogLink(file: LogFile, listSearch: string): string {
  const back = new URLSearchParams({ back: listSearch });
  return `${getLogPath(file.role, getRunKey(file))}?${back.toString()}`;
}

interface ChangeRunButtonProps {
  row: LogRow;
  isChanging: boolean;
  onChangeRun: (change: RunChange) => void;
}

function ChangeRunButton({ row, isChanging, onChangeRun }: ChangeRunButtonProps) {
  const { run } = row;
  if (run === null || !row.isLatestAttempt || !isChangeableRun(run)) {
    return null;
  }
  const roleName = getRoleName(row.role);
  if (getRunStatus(run).isFinished) {
    return (
      <Button disabled={isChanging} onClick={() => onChangeRun({ run, roleName, kind: "rerun" })}>
        다시 돌리기
      </Button>
    );
  }
  return (
    <Button
      data-variant="danger"
      disabled={isChanging}
      onClick={() => onChangeRun({ run, roleName, kind: "cancel" })}
    >
      취소
    </Button>
  );
}

function UnreadRows({ rows }: { rows: LogRow[] }) {
  const { search } = useLocation();
  const files = rows.flatMap((row) => row.files);
  return (
    <tr>
      <td colSpan={COLUMN_COUNT}>
        <details className={listStyles.unread}>
          <summary>
            정보를 읽지 못한 로그 <span className="data">{rows.length}</span>개
          </summary>
          <span className={listStyles.views}>
            {files.map((file) => (
              <Link key={`${file.role}/${getRunKey(file)}`} to={getLogLink(file, search)}>
                {getRoleName(file.role)} <span className="data">{file.runId}</span>
              </Link>
            ))}
          </span>
        </details>
      </td>
    </tr>
  );
}
