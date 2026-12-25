import { type QueryClient, type UseMutationResult, type UseQueryResult, useQueryClient } from "@tanstack/react-query";
import { type JSX, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { logPathOf, logsQueryKeys } from "@/api/logs";
import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { logPath, runUrl } from "@/config/dashboard";
import { ROLES, type Role, RoleKey } from "@/config/engine";
import { type ChangeRun, useChangeRun } from "@/features/dashboard/hooks/use-change-run";
import { roleOfRun } from "@/features/dashboard/utils/stage";
import { type RunStatus, statusOfRun } from "@/features/dashboard/utils/status-tone";
import { IssueLink, NoLogs, roleName, targetHrefOf } from "@/features/logs/components/log-parts";
import { type RunChange, RunChangeDialog } from "@/features/logs/components/run-change-dialog";
import { type LogIssues, useGetLogIssues } from "@/features/logs/hooks/use-get-log-issues";
import { useGetLogRuns } from "@/features/logs/hooks/use-get-log-runs";
import { MORE_SUMMARY_ROWS, type RowSummary, useGetLogSummaries } from "@/features/logs/hooks/use-get-log-summaries";
import { useGetLogs } from "@/features/logs/hooks/use-get-logs";
import type { LogDay, LogFile, LogHeader, LogList, LogRow, LogRowTarget } from "@/features/logs/types/logs";
import { parseLog, runKeyOf } from "@/features/logs/utils/logs";
import {
  NO_DAY_LABEL, createdPullOf, filterRowsByTarget, groupRowsByDay, isPeriodicRole, isUnreadRow, logRowsOf, mergeRowsByRun, parseTargetKey,
  rowsMaybeForTarget, rowsOfRunsWithoutLog, targetKeyOf, targetLabelOf,
} from "@/features/logs/utils/rows";
import { issueNumbersOf } from "@/features/logs/utils/summary";
import type { WorkflowRun } from "@/types/github";
import { StatusTone } from "@/types/status-tone";
import { clockText, fullTimeText } from "@/utils/time";
import styles from "@styles/components/ui/data-table.module.css";
import own from "@styles/app/routes/logs/logs.module.css";
import list from "@styles/app/routes/logs/list.module.css";

const ALL: string = "all";
const COLUMN_COUNT: number = 6;
// 주기 점검 줄에 이 수까지만 이슈 번호를 적고 나머지는 「외 n개」로 줄여요
const MAX_PERIODIC_ISSUES: number = 4;

type Summaries = Map<string, RowSummary | null | undefined>;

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

/** 요약을 읽었거나 읽는 중인 로그인지예요. 한 번에 몇 개만 읽어서 오래된 로그는 아니에요. */
function isSummarized(file: LogFile, summaries: Summaries): boolean {
  return summaries.has(logPathOf(file, "log"));
}

/**
 * 이 실행에서 한 일 한 문장과, 그 뒤에 누구에게 넘겼는지예요. 읽는 중이면 「읽는 중」, 둘 다 없으면 줄표예요.
 * 한 일을 모르는 로그는 넘긴 곳만 보여요. 주기 점검 줄은 넘긴 곳이 한 일과 같은 말이라 한 일만 보여요.
 */
function SummaryText({ summary, withHandoff }: { summary: RowSummary | null | undefined; withHandoff: boolean }): JSX.Element {
  if (summary === undefined) {
    return <span className={own.hint}>읽는 중</span>;
  }
  if (summary === null || (!summary.did && !summary.handoff)) {
    return <NoValue />;
  }
  if (!summary.did) {
    return <span className={`${summary.fromLog ? "data " : ""}${own.resultCell}`} title={summary.handoff}>{summary.handoff}</span>;
  }
  return (
    <span className={list.did}>
      <span className={list.didText} title={summary.did}>{summary.did}</span>
      {withHandoff && summary.handoff && !summary.fromLog ? <span className={list.handoff}>{summary.handoff}</span> : null}
    </span>
  );
}

function ResultCell({ row, summaries }: { row: LogRow; summaries: Summaries }): JSX.Element {
  if (row.files.length === 0) {
    // 로그가 없는 실행이에요. 줄표면 결과가 없다는 뜻으로 읽혀서 까닭을 적어요
    return <span className={own.hint}>{row.run !== null && statusOfRun(row.run).isFinished ? "로그 없음" : "끝나면 올라와요"}</span>;
  }
  const summaryOf = (file: LogFile): JSX.Element => {
    // 요약 대상이 아닌 로그(키가 없음)는 「안 읽음」이에요. 줄표면 결과가 없다는 뜻으로 읽혀요
    return isSummarized(file, summaries)
      ? <SummaryText summary={summaries.get(logPathOf(file, "log"))} withHandoff={!row.isPeriodic} />
      : <span className={own.hint}>안 읽음</span>;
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

interface RowProps {
  readonly row: LogRow;
  readonly params: URLSearchParams;
  readonly issues: LogIssues;
  readonly periodicIssuesOf: (row: LogRow) => number[];
}

/** 대상 자체의 화면이에요. 이슈와 대화는 대시보드, PR 은 GitHub 으로 가요. */
function TargetOpenLink({ target }: { target: LogRowTarget }): JSX.Element {
  const label: string = `${targetLabelOf(target)} 열기`;
  const href = targetHrefOf(target);
  return href.inApp
    ? <Link className={list.open} to={href.to} aria-label={label} title={label}>↗</Link>
    : <a className={list.open} href={href.to} aria-label={label} title={label}>↗</a>;
}

/** 주기 점검은 이슈 여럿을 다뤄요. 「이슈 #13, #15」 처럼 번호만 적어요. */
function PeriodicIssues({ numbers }: { numbers: readonly number[] }): JSX.Element | null {
  if (numbers.length === 0) {
    // 줄표를 그리면 빠진 데이터처럼 보여요
    return null;
  }
  const rest: number = numbers.length - MAX_PERIODIC_ISSUES;
  return (
    <span className={list.ink}>
      이슈 <span className="data">{numbers.slice(0, MAX_PERIODIC_ISSUES).map((number: number) => `#${number}`).join(", ")}</span>
      {rest > 0 ? <> 외 <span className="data">{rest}</span>개</> : null}
    </span>
  );
}

function TargetCell({ row, params, issues, periodicIssuesOf }: RowProps): JSX.Element | null {
  const target: LogRowTarget | null = row.target;
  if (target === null) {
    if (row.isPeriodic) {
      return <PeriodicIssues numbers={periodicIssuesOf(row)} />;
    }
    // 번호를 못 찾은 실행은 실행 제목으로 무엇을 했는지 보여 줘요
    return row.run === null ? <NoValue /> : <span className={`data-muted ${own.resultCell}`} title={row.run.display_title}>{row.run.display_title}</span>;
  }
  if (row.issue !== null) {
    // 기반 이슈가 먼저예요. PR 로 돈 테스터·리뷰어 줄은 PR 번호를 뒤에 작게 둬요
    const issue: LogRowTarget = { kind: "issue", number: row.issue };
    const title: string | null = issues.titleOf(row.issue);
    return (
      <span className={list.target}>
        <IssueLink
          number={row.issue}
          title={title}
          to={searchWith(params, "target", targetKeyOf(issue))}
          oneLine
          label={`${targetLabelOf(issue)}${title === null ? "" : ` ${title}`} 로그만 보기`}
        />
        <TargetOpenLink target={issue} />
        {target.kind === "pr"
          ? (
            <a className={list.pull} href={targetHrefOf(target).to} aria-label={`${targetLabelOf(target)} GitHub 에서 열기`}>
              PR <span className="data-muted">#{target.number}</span>
            </a>
          )
          : null}
      </span>
    );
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
  if (row.isPeriodic) {
    return <span className={list.ink}>주기 점검</span>;
  }
  const attempt: number = row.files[0]?.attempt ?? 1;
  return (
    <>
      <span className={list.ink}>{roleName(row.role)}</span>
      {attempt > 1 ? <span className="data-muted"> · {attempt}번째 시도</span> : null}
    </>
  );
}

interface RunButtonProps {
  readonly row: LogRow;
  // 요청을 보내는 중이면 모든 줄의 버튼을 잠가요
  readonly isChanging: boolean;
  readonly onChangeRun: (change: RunChange) => void;
}

/** 끝난 실행은 다시 돌리고 도는 실행은 취소해요. 일꾼·테스터·리뷰어 실행의 마지막 시도 줄에만 있어요. */
function RunButton({ row, isChanging, onChangeRun }: RunButtonProps): JSX.Element | null {
  const run: WorkflowRun | null = row.run;
  if (run === null || !row.isLatestAttempt || roleOfRun(run) === null) {
    return null;
  }
  const who: string = roleName(row.role);
  return statusOfRun(run).isFinished
    ? <button type="button" disabled={isChanging} onClick={(): void => onChangeRun({ run: run, who: who, kind: "rerun" })}>다시 돌리기</button>
    : <button type="button" data-variant="danger" disabled={isChanging} onClick={(): void => onChangeRun({ run: run, who: who, kind: "cancel" })}>취소</button>;
}

function LogRowView({ row, summaries, isChanging, onChangeRun, ...rest }: RowProps & RunButtonProps & { summaries: Summaries }): JSX.Element {
  const status = row.state === null ? null : statusOfRun(row.state);
  return (
    <tr>
      <td className={styles.meta}>
        {row.started === null
          ? <NoValue />
          : <time dateTime={row.started} title={fullTimeText(row.started)}>{clockText(row.started)}</time>}
      </td>
      <td><RoleCell row={row} /></td>
      <td><TargetCell row={row} {...rest} /></td>
      <td>{status === null ? <NoValue /> : <StatusBadge tone={status.tone} label={status.label} />}</td>
      <td><ResultCell row={row} summaries={summaries} /></td>
      <td className={list.stick}>
        <div className={styles.actions}>
          {row.files.map((file: LogFile) => (
            <Link key={file.role} to={logPath(file.role, runKeyOf(file))} aria-label={`${roleName(file.role)} ${file.runId} 로그 보기`}>
              {row.isPeriodic ? roleName(file.role) : "로그"}
            </Link>
          ))}
          {/* 로그가 있으면 로그 화면에 GitHub Actions 로 가는 버튼이 있어요. 로그가 없는 실행만 여기서 바로 가요 */}
          {row.files.length === 0
            ? <a href={runUrl(row.runId)} target="_blank" rel="noopener noreferrer" aria-label={`${roleName(row.role)} ${row.runId} GitHub Actions 에서 보기(새 탭)`}>GitHub</a>
            : null}
          <RunButton row={row} isChanging={isChanging} onChangeRun={onChangeRun} />
        </div>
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
          <summary>정보를 읽지 못한 로그 <span className="data">{rows.length}</span>개</summary>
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

/**
 * 닫힌 PR 은 보드에 없어요. 일꾼 로그의 「PR #18 생성됨 (claude/issue-17 → main)」 줄로 PR 과 이슈를 이어요.
 * 요약 훅이 캐시에 둔 원문만 봐서 요청이 늘지 않아요. 로그의 대상이 그 이슈일 때만 믿어요.
 */
function createdPullsReader(queryClient: QueryClient, files: readonly LogFile[]): (pullNumber: number) => number | null {
  const headerOf = headerReader(queryClient);
  const issues: Map<number, number> = new Map();
  for (const file of files.filter((found: LogFile) => found.role === RoleKey.WORK)) {
    const text: string | undefined = queryClient.getQueryData<string>(logsQueryKeys.text(logPathOf(file, "log")));
    const created = text === undefined ? null : createdPullOf(text);
    if (created !== null && headerOf(file)?.target === `issue#${created.issue}`) {
      issues.set(created.pull, created.issue);
    }
  }
  return (pullNumber: number): number | null => issues.get(pullNumber) ?? null;
}

/** 주기 점검 줄이 다룬 이슈 번호예요. 요약 훅이 캐시에 둔 원문에서 읽어 요청이 늘지 않아요. */
function periodicIssuesReader(queryClient: QueryClient): (row: LogRow) => number[] {
  return (row: LogRow): number[] => issueNumbersOf(row.files.flatMap((file: LogFile) => {
    const text: string | undefined = queryClient.getQueryData<string>(logsQueryKeys.text(logPathOf(file, "log")));
    return text === undefined ? [] : parseLog(text).lines;
  }));
}

export function LogListRoute(): JSX.Element {
  const [searchParams] = useSearchParams();
  const queryClient: QueryClient = useQueryClient();
  const issues: LogIssues = useGetLogIssues();
  const logsQuery: UseQueryResult<LogList, Error> = useGetLogs();
  const runsQuery: UseQueryResult<Map<number, WorkflowRun>, Error> = useGetLogRuns();
  const changeRun: ChangeRun = useChangeRun();
  // 다시 돌리거나 취소하려고 고른 실행. 확인 창이 열려 있는 동안만 값이 있어요
  const [runChange, setRunChange] = useState<RunChange | null>(null);
  // 「한 일 더 읽기」를 누른 만큼 더 읽는 줄 수
  const [moreSummaries, setMoreSummaries] = useState<number>(0);
  const role: string = ROLES.some((found: Role) => found.key === searchParams.get("role")) ? searchParams.get("role") as string : ALL;
  const items: SubMenuItem[] = [[ALL, "전체"] as const, ...ROLES.map((found: Role) => [found.key, found.name] as const)]
    .map(([key, label]): SubMenuItem => ({ to: key === ALL ? "?" : `?role=${key}`, label: label, isActive: (): boolean => role === key }));

  // 몇 분마다 도는 역할은 「전체」에서 기본으로 숨겨 일꾼·테스터·리뷰어 실행이 묻히지 않게 해요
  const showPeriodic: boolean = searchParams.get("periodic") === "1";
  const files: LogFile[] = (logsQuery.data?.files ?? []).filter((file: LogFile) =>
    role === ALL ? showPeriodic || !isPeriodicRole(file.role) : file.role === role);
  const target: LogRowTarget | null = parseTargetKey(searchParams.get("target"));
  const targetKey: string | null = target === null ? null : targetKeyOf(target);
  // 일꾼 로그는 다른 역할 탭에서도 PR 을 이슈와 이어 줘요
  const issueOfCreatedPull = createdPullsReader(queryClient, logsQuery.data?.files ?? []);
  const issueOfPull = (pullNumber: number): number | null => issues.issueOfPull(pullNumber) ?? issueOfCreatedPull(pullNumber);
  const logRows: LogRow[] = logRowsOf(files, runsQuery.data ?? new Map(), headerReader(queryClient), role === ALL, issueOfPull);
  // 로그가 없는 실행(도는 중이거나 엔진이 로그를 못 올린 실행)도 같은 목록에 넣어요. 착수 워크플로의 실행은 착수 탭에서 보여요
  const runRows: LogRow[] = rowsOfRunsWithoutLog(runsQuery.data?.values() ?? [], logsQuery.data?.files ?? [], role === ALL, issueOfPull)
    .filter((row: LogRow) => role === ALL ? showPeriodic || !isPeriodicRole(row.role) : row.role === role);
  const allRows: LogRow[] = mergeRowsByRun(logRows, runRows);
  // 거를 때는 남을 줄과 대상을 아직 모르는 줄의 머리말을 읽어요. 요약도 거른 줄에서 골라요
  // ponytail: 처음에는 SUMMARY_ROWS 개만 읽어요. 읽어서 대상이 다른 줄은 빠지고 다음 줄을 읽어요
  const candidates: LogRow[] = rowsMaybeForTarget(allRows, targetKey);
  const summaries: Summaries = useGetLogSummaries(candidates.flatMap((row: LogRow) => row.files), moreSummaries);
  const rows: LogRow[] = filterRowsByTarget(allRows, targetKey);
  // 머리말을 읽고도 대상이 없는 로그(스킬 채점)는 더 기다릴 게 없어 세지 않아요
  const unknownCount: number = targetKey === null
    ? 0
    : candidates.filter((row: LogRow) =>
      row.target === null && row.files.some((file: LogFile) => summaries.get(logPathOf(file, "log")) === undefined)).length;
  const days: LogDay[] = groupRowsByDay(rows);
  const unreadCount: number = rows.flatMap((row: LogRow) => row.files).filter((file: LogFile) => !isSummarized(file, summaries)).length;
  const isPending: boolean = logsQuery.isPending || runsQuery.isPending;
  const statuses: RunStatus[] = rows.flatMap((row: LogRow) => row.state === null ? [] : statusOfRun(row.state));
  const runningCount: number = statuses.filter((status: RunStatus) => !status.isFinished).length;
  const failedCount: number = statuses.filter((status: RunStatus) => status.tone === StatusTone.FAILED).length;
  const change: UseMutationResult<void, Error, number> = runChange?.kind === "cancel" ? changeRun.cancel : changeRun.rerun;

  return (
    <section>
      <PageHeader
        title="로그"
        description="역할마다 일한 기록이에요."
      />
      <SubMenu items={items} label="역할" />
      {role === ALL
        ? (
          <p className={own.hint}>
            {showPeriodic ? "착수·지켜보기·정리를 「주기 점검」으로 묶었어요. " : "착수·지켜보기·정리는 숨겼어요. "}
            <Link to={searchWith(searchParams, "periodic", showPeriodic ? null : "1")}>{showPeriodic ? "숨기기" : "함께 보기"}</Link>
          </p>
        )
        : <p className={list.ink}>{roleName(role)} — {ROLES.find((found: Role) => found.key === role)?.about}.</p>}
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
        : <p className={own.hint}>로그 <span className="data">{unknownCount}</span>개를 더 확인하는 중이에요.</p>}
      {/* 실행 목록이 와야 시각과 상태를 알아요. 그 전에 그리면 모두 「날짜 모름」에 갔다가 옮겨 가요 */}
      {isPending && !logsQuery.isLoadingError ? <QueryLoading /> : null}
      {logsQuery.isLoadingError ? <QueryErrorNotice error={logsQuery.error} /> : null}
      {runsQuery.isLoadingError ? <QueryErrorNotice error={runsQuery.error} /> : null}
      <RefetchFailure isRefetchError={logsQuery.isRefetchError || runsQuery.isRefetchError} />
      {changeRun.rerun.isError ? <QueryErrorNotice error={changeRun.rerun.error} /> : null}
      {changeRun.cancel.isError ? <QueryErrorNotice error={changeRun.cancel.error} /> : null}
      {logsQuery.data === undefined || runsQuery.isPending || logsQuery.data.files.length > 0 ? null : <NoLogs compact={allRows.length > 0} />}
      {logsQuery.data === undefined || runsQuery.isPending || rows.length === 0
        ? null
        : (
          <p className={list.ink} aria-live="polite">
            실행 <span className="data">{rows.length}</span>번 · 도는 중 <span className="data">{runningCount}</span> · 실패 <span className="data">{failedCount}</span>
          </p>
        )}
      {logsQuery.data === undefined || runsQuery.isPending
        ? null
        : allRows.length === 0 && logsQuery.data.files.length === 0
          ? null
          : (
            <div className={styles.scroll}>
              {logsQuery.data.truncated
                ? <p className={own.truncated}>로그가 너무 많아 오래된 것은 빠졌을 수 있어요.</p>
                : null}
              <table className={styles.table} aria-label="실행과 로그">
                <thead>
                  <tr>
                    <th scope="col">시각</th>
                    <th scope="col">역할</th>
                    <th scope="col">대상</th>
                    <th scope="col">상태</th>
                    <th scope="col">한 일</th>
                    <th scope="col"><span className="sr-only">동작</span></th>
                  </tr>
                </thead>
                {days.map((day: LogDay) => (
                  <tbody key={day.label}>
                    <tr className={list.day}>
                      <th scope="colgroup" colSpan={COLUMN_COUNT}>{day.label}</th>
                    </tr>
                    {day.rows.filter((row: LogRow) => day.label !== NO_DAY_LABEL || !isUnreadRow(row)).map((row: LogRow) => (
                      <LogRowView
                        key={row.key}
                        row={row}
                        summaries={summaries}
                        params={searchParams}
                        issues={issues}
                        periodicIssuesOf={periodicIssuesReader(queryClient)}
                        isChanging={changeRun.rerun.isPending || changeRun.cancel.isPending}
                        onChangeRun={setRunChange}
                      />
                    ))}
                    {day.label === NO_DAY_LABEL && day.rows.some(isUnreadRow)
                      ? <UnreadRows rows={day.rows.filter(isUnreadRow)} />
                      : null}
                  </tbody>
                ))}
              </table>
              {unreadCount === 0
                ? null
                : (
                  <p className={`${own.note} ${list.more}`}>
                    오래된 로그 <span className="data">{unreadCount}</span>개는 한 일을 아직 읽지 않았어요.{" "}
                    <button type="button" onClick={(): void => setMoreSummaries(moreSummaries + MORE_SUMMARY_ROWS)}>더 읽기</button>
                  </p>
                )}
              {rows.length === 0
                ? (
                  <div className={styles.empty}>
                    <p>{target !== null ? "이 대상의 로그가 없어요." : role === ALL ? "아직 로그가 없어요." : `${roleName(role)} 로그가 아직 없어요.`}</p>
                  </div>
                )
                : null}
            </div>
          )}
      {runChange === null ? null : (
        <RunChangeDialog
          change={runChange}
          isPending={change.isPending}
          onConfirm={(): void => change.mutate(runChange.run.id, { onSettled: (): void => setRunChange(null) })}
          onClose={(): void => setRunChange(null)}
        />
      )}
    </section>
  );
}
