import { type QueryClient, type UseQueryResult, useQueryClient } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { logPathOf, logsQueryKeys } from "@/api/logs";
import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { logPath } from "@/config/dashboard";
import { ROLES, type Role } from "@/config/engine";
import { statusOfRun } from "@/features/dashboard/utils/status-tone";
import { NoLogs, roleName, targetHrefOf } from "@/features/logs/components/log-parts";
import { useGetLogRuns } from "@/features/logs/hooks/use-get-log-runs";
import { useGetLogSummaries } from "@/features/logs/hooks/use-get-log-summaries";
import { useGetLogs } from "@/features/logs/hooks/use-get-logs";
import type { LogDay, LogFile, LogHeader, LogList, LogRow, LogRowTarget } from "@/features/logs/types/logs";
import { parseLog, runKeyOf } from "@/features/logs/utils/logs";
import {
  NO_DAY_LABEL, filterRowsByTarget, groupRowsByDay, isPeriodicRole, isUnreadRow, logRowsOf, parseTargetKey, rowsMaybeForTarget,
  targetKeyOf, targetLabelOf,
} from "@/features/logs/utils/rows";
import type { LogSummary } from "@/features/logs/utils/summary";
import type { WorkflowRun } from "@/types/github";
import { clockText, fullTimeText } from "@/utils/time";
import styles from "@styles/components/ui/data-table.module.css";
import own from "@styles/app/routes/logs/logs.module.css";
import list from "@styles/app/routes/logs/list.module.css";

const ALL: string = "all";
const COLUMN_COUNT: number = 6;

type Summaries = Map<string, LogSummary | null | undefined>;

/** 지금 주소의 검색어에서 key 하나만 바꾼 "?…" 이에요. value 가 null 이면 지워요. */
function searchWith(params: URLSearchParams, key: string, value: string | null): string {
  const next: URLSearchParams = new URLSearchParams(params);
  if (value === null) {
    next.delete(key);
  } else {
    next.set(key, value);
  }
  return `?${next.toString()}`;
}

/** 요약 하나. 읽는 중이면 「읽는 중」, 요약이 없으면 줄표예요. */
function SummaryText({ summary }: { summary: LogSummary | null | undefined }): JSX.Element {
  if (summary === undefined) {
    return <span className={own.hint}>읽는 중</span>;
  }
  // handoff 가 비었거나 null 이면 줄표예요
  if (summary === null || !summary.handoff) {
    return <NoValue />;
  }
  return <span className={`${summary.fromLog ? "data " : ""}${own.resultCell}`} title={summary.handoff}>{summary.handoff}</span>;
}

function ResultCell({ row, summaries }: { row: LogRow; summaries: Summaries }): JSX.Element {
  const summaryOf = (file: LogFile): JSX.Element => {
    const path: string = logPathOf(file, "log");
    // 요약 대상이 아닌 로그(키가 없음)도 줄표예요
    return summaries.has(path) ? <SummaryText summary={summaries.get(path)} /> : <NoValue />;
  };
  if (!row.isPeriodic) {
    return summaryOf(row.files[0]);
  }
  return (
    <ul className={list.periodicResults}>
      {row.files.map((file: LogFile) => (
        <li key={file.role}><span className={list.periodicRole}>{roleName(file.role)}</span> {summaryOf(file)}</li>
      ))}
    </ul>
  );
}

/** 대상 자체의 화면이에요. 이슈와 대화는 대시보드, PR 은 GitHub 으로 가요. */
function TargetOpenLink({ target }: { target: LogRowTarget }): JSX.Element {
  const label: string = `${targetLabelOf(target)} 열기`;
  const href = targetHrefOf(target);
  return href.inApp
    ? <Link className={list.open} to={href.to} aria-label={label} title={label}>↗</Link>
    : <a className={list.open} href={href.to} aria-label={label} title={label}>↗</a>;
}

function TargetCell({ row, params }: { row: LogRow; params: URLSearchParams }): JSX.Element | null {
  const target: LogRowTarget | null = row.target;
  if (target === null) {
    // 주기 점검은 대상 하나를 다루지 않아요. 줄표를 그리면 빠진 데이터처럼 보여요
    return row.isPeriodic ? null : <NoValue />;
  }
  return (
    <span className={list.target}>
      <Link to={searchWith(params, "target", targetKeyOf(target))} aria-label={`${targetLabelOf(target)} 로그만 보기`}>
        {targetLabelOf(target)}
      </Link>
      <TargetOpenLink target={target} />
    </span>
  );
}

function RoleCell({ row }: { row: LogRow }): JSX.Element {
  const file: LogFile = row.files[0];
  if (row.isPeriodic) {
    return <span className={list.ink}>주기 점검</span>;
  }
  return (
    <>
      <Link to={logPath(file.role, runKeyOf(file))}>{roleName(file.role)}</Link>
      {file.attempt > 1 ? <span className="data-muted"> · {file.attempt}번째 시도</span> : null}
    </>
  );
}

function LogRowView({ row, summaries, params }: { row: LogRow; summaries: Summaries; params: URLSearchParams }): JSX.Element {
  const status = row.state === null ? null : statusOfRun(row.state);
  return (
    <tr>
      <td className={styles.meta}>
        {row.started === null
          ? <NoValue />
          : <time dateTime={row.started} title={fullTimeText(row.started)}>{clockText(row.started)}</time>}
      </td>
      <td><RoleCell row={row} /></td>
      <td><TargetCell row={row} params={params} /></td>
      <td>{status === null ? <NoValue /> : <StatusBadge tone={status.tone} label={status.label} />}</td>
      <td><ResultCell row={row} summaries={summaries} /></td>
      <td>
        <span className={list.views}>
          {row.files.map((file: LogFile) => (
            <Link key={file.role} to={logPath(file.role, runKeyOf(file))} aria-label={`${roleName(file.role)} ${file.runId} 로그 보기`}>
              {row.isPeriodic ? roleName(file.role) : "보기"}
            </Link>
          ))}
        </span>
      </td>
    </tr>
  );
}

/** 시각·상태·대상을 모두 모르는 줄은 줄표만 늘어놓지 않고 한 줄로 접어 둬요. 펼치면 로그로 가는 링크예요. */
function UnreadRows({ rows }: { rows: readonly LogRow[] }): JSX.Element {
  return (
    <tr>
      <td colSpan={COLUMN_COUNT}>
        <details className={list.unread}>
          <summary>머리말을 읽지 못한 로그 <span className="data">{rows.length}</span>개</summary>
          <span className={list.views}>
            {rows.flatMap((row: LogRow) => row.files).map((file: LogFile) => (
              <Link key={`${file.role}/${runKeyOf(file)}`} to={logPath(file.role, runKeyOf(file))}>
                {roleName(file.role)} <span className="data">{file.runId}</span>
              </Link>
            ))}
          </span>
        </details>
      </td>
    </tr>
  );
}

/** 요약 훅이 이미 읽어 캐시에 둔 원문에서 첫 줄 머리말만 읽어요. */
function headerReader(queryClient: QueryClient): (file: LogFile) => LogHeader | null {
  // ponytail: 요약 훅이 원문을 다 읽으면 다시 그려지므로 그때 캐시에서 꺼내요. 따로 구독하지 않아요
  return (file: LogFile): LogHeader | null => {
    const text: string | undefined = queryClient.getQueryData<string>(logsQueryKeys.text(logPathOf(file, "log")));
    return text === undefined ? null : parseLog(text.slice(0, text.indexOf("\n") + 1 || undefined)).header;
  };
}

export function LogListRoute(): JSX.Element {
  const [searchParams] = useSearchParams();
  const queryClient: QueryClient = useQueryClient();
  const logsQuery: UseQueryResult<LogList, Error> = useGetLogs();
  const runsQuery: UseQueryResult<Map<number, WorkflowRun>, Error> = useGetLogRuns();
  const role: string = ROLES.some((found: Role) => found.key === searchParams.get("role")) ? searchParams.get("role") as string : ALL;
  const items: SubMenuItem[] = [[ALL, "전체"] as const, ...ROLES.map((found: Role) => [found.key, found.name] as const)]
    .map(([key, label]): SubMenuItem => ({ to: key === ALL ? "?" : `?role=${key}`, label: label, isActive: (): boolean => role === key }));

  // 몇 분마다 도는 역할은 「전체」에서 기본으로 숨겨 일꾼·테스터·리뷰어 실행이 묻히지 않게 해요
  const showPeriodic: boolean = searchParams.get("periodic") === "1";
  const files: LogFile[] = (logsQuery.data?.files ?? []).filter((file: LogFile) =>
    role === ALL ? showPeriodic || !isPeriodicRole(file.role) : file.role === role);
  const target: LogRowTarget | null = parseTargetKey(searchParams.get("target"));
  const targetKey: string | null = target === null ? null : targetKeyOf(target);
  const allRows: LogRow[] = logRowsOf(files, runsQuery.data ?? new Map(), headerReader(queryClient), role === ALL);
  // 거를 때는 남을 줄과 대상을 아직 모르는 줄의 머리말을 읽어요. 요약도 거른 줄에서 골라요
  // ponytail: 한 번에 SUMMARY_ROWS 개씩 읽어요. 읽어서 대상이 다른 줄은 빠지고 다음 줄을 읽어요
  const candidates: LogRow[] = rowsMaybeForTarget(allRows, targetKey);
  const summaries: Summaries = useGetLogSummaries(candidates.flatMap((row: LogRow) => row.files));
  const rows: LogRow[] = filterRowsByTarget(allRows, targetKey);
  const unknownCount: number = targetKey === null ? 0 : candidates.filter((row: LogRow) => row.target === null).length;
  const days: LogDay[] = groupRowsByDay(rows);
  const isPending: boolean = logsQuery.isPending || runsQuery.isPending;

  return (
    <section>
      <PageHeader
        title="로그"
        description="역할마다 GitHub Actions 에서 남긴 실행 로그예요. 무엇을 했고 어디서 막혔는지 줄 단위로 보고, Claude 와 나눈 대화도 볼 수 있어요."
      />
      <SubMenu items={items} label="역할" />
      {role === ALL
        ? (
          <p className={own.hint}>
            {showPeriodic ? "몇 분마다 도는 착수·지켜보기·정리를 「주기 점검」 한 줄로 묶어 보여요. " : "몇 분마다 도는 착수·지켜보기·정리는 숨겼어요. 각 탭에서 볼 수 있어요. "}
            <Link to={searchWith(searchParams, "periodic", showPeriodic ? null : "1")}>{showPeriodic ? "숨기기" : "함께 보기"}</Link>
          </p>
        )
        : null}
      {target === null
        ? null
        : (
          <p className={list.chip}>
            <span className="data">{targetLabelOf(target)}</span> 로그만 보는 중 ·{" "}
            <Link to={searchWith(searchParams, "target", null)}>모두 보기</Link>
          </p>
        )}
      {unknownCount === 0 || isPending
        ? null
        : <p className={own.hint}>대상을 아직 모르는 로그 <span className="data">{unknownCount}</span>개는 머리말을 읽는 대로 더하거나 빼요.</p>}
      {/* 실행 목록이 와야 시각과 상태를 알아요. 그 전에 그리면 모두 「날짜 모름」에 갔다가 옮겨 가요 */}
      {isPending && !logsQuery.isLoadingError ? <QueryLoading /> : null}
      {logsQuery.isLoadingError ? <QueryErrorNotice error={logsQuery.error} /> : null}
      {runsQuery.isLoadingError ? <QueryErrorNotice error={runsQuery.error} /> : null}
      <RefetchFailure isRefetchError={logsQuery.isRefetchError || runsQuery.isRefetchError} />
      {logsQuery.data === undefined || runsQuery.isPending
        ? null
        : logsQuery.data.files.length === 0
          ? <NoLogs />
          : (
            <div className={styles.scroll}>
              {logsQuery.data.truncated
                ? <p className={own.truncated}>로그가 너무 많아 일부만 보여요. 오래된 로그가 빠졌을 수 있어요.</p>
                : null}
              <table className={styles.table} aria-label="실행 로그">
                <thead>
                  <tr>
                    <th scope="col">시각</th>
                    <th scope="col">역할</th>
                    <th scope="col">대상</th>
                    <th scope="col">상태</th>
                    <th scope="col">결과</th>
                    <th scope="col"><span className="sr-only">로그 보기</span></th>
                  </tr>
                </thead>
                {days.map((day: LogDay) => (
                  <tbody key={day.label}>
                    <tr className={list.day}>
                      <th scope="colgroup" colSpan={COLUMN_COUNT}>{day.label}</th>
                    </tr>
                    {day.rows.filter((row: LogRow) => day.label !== NO_DAY_LABEL || !isUnreadRow(row)).map((row: LogRow) => (
                      <LogRowView key={row.key} row={row} summaries={summaries} params={searchParams} />
                    ))}
                    {day.label === NO_DAY_LABEL && day.rows.some(isUnreadRow)
                      ? <UnreadRows rows={day.rows.filter(isUnreadRow)} />
                      : null}
                  </tbody>
                ))}
              </table>
              {rows.length === 0
                ? (
                  <div className={styles.empty}>
                    <p>{target === null ? `${roleName(role)} 역할의 로그가 아직 없어요.` : "이 대상의 로그가 없어요."}</p>
                  </div>
                )
                : null}
            </div>
          )}
    </section>
  );
}
