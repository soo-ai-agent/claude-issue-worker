import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { logPathOf } from "@/api/logs";
import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { NoValue } from "@/components/ui/no-value";
import { StatusBadge } from "@/components/ui/status-badge";
import { logPath } from "@/config/dashboard";
import { ROLES, type Role } from "@/config/engine";
import { NoLogs, TargetLink, roleName } from "@/features/logs/components/log-parts";
import { useGetBoard } from "@/features/dashboard/hooks/use-get-board";
import { statusOfRun } from "@/features/dashboard/utils/status-tone";
import { useGetLogSummaries } from "@/features/logs/hooks/use-get-log-summaries";
import { useGetLogs } from "@/features/logs/hooks/use-get-logs";
import type { LogFile, LogList } from "@/features/logs/types/logs";
import { parseTarget, runKeyOf, sizeText } from "@/features/logs/utils/logs";
import type { LogSummary } from "@/features/logs/utils/summary";
import type { Board } from "@/types/dashboard";
import type { WorkflowRun } from "@/types/github";
import { StatusTone } from "@/types/status-tone";
import { fullTimeText, shortTimeText } from "@/utils/time";
import styles from "@styles/components/ui/data-table.module.css";
import own from "@styles/app/routes/logs/logs.module.css";

const ALL: string = "all";
// 몇 분마다 도는 역할이에요. 「전체」에서는 기본으로 숨겨 일꾼·테스터·리뷰어 실행이 묻히지 않게 해요
const PERIODIC_ROLES: readonly string[] = ["dispatch", "watch", "cleanup"];
/** 「결과」 칸. 요약 대상이 아니면 안내, 읽는 중이면 「읽는 중」, 남긴 줄이 없으면 줄표예요. */
function ResultCell({ isTarget, summary }: { isTarget: boolean; summary: LogSummary | null | undefined }): JSX.Element {
  if (!isTarget) {
    return <span className={own.hint}>열면 보여요</span>;
  }
  if (summary === undefined) {
    return <span className={own.hint}>읽는 중</span>;
  }
  if (summary === null || summary.handoff === "") {
    return <NoValue />;
  }
  return <span className={`${summary.fromLog ? "data " : ""}${own.resultCell}`} title={summary.handoff}>{summary.handoff}</span>;
}

function LogRow({ file, run, children }: { file: LogFile; run: WorkflowRun | undefined; children: JSX.Element }): JSX.Element {
  // ponytail: 상태는 최근 실행 목록에서만 찾는다. 오래된 실행은 머리말을 열어 봐야 알아서 「기록됨」으로 둔다
  const status = run === undefined ? { tone: StatusTone.IDLE, label: "기록됨" } : statusOfRun(run);
  return (
    <tr>
      <td>
        {run === undefined
          ? <NoValue />
          : <time dateTime={run.run_started_at} title={fullTimeText(run.run_started_at)}>{shortTimeText(run.run_started_at)}</time>}
      </td>
      <td>{roleName(file.role)}{file.attempt > 1 ? <span className="data-muted"> · {file.attempt}번째 시도</span> : null}</td>
      <td><TargetLink target={run === undefined ? null : parseTarget(run.display_title)} /></td>
      <td><StatusBadge tone={status.tone} label={status.label} /></td>
      <td>{children}</td>
      <td>{sizeText(file.size)}</td>
      <td><Link to={logPath(file.role, runKeyOf(file))} aria-label={`${roleName(file.role)} ${file.runId} 로그 보기`}>보기</Link></td>
    </tr>
  );
}

export function LogListRoute(): JSX.Element {
  const [searchParams] = useSearchParams();
  const logsQuery: UseQueryResult<LogList, Error> = useGetLogs();
  // 대상과 시각은 실행 화면이 이미 읽는 최근 실행 목록에서 찾는다. 행마다 로그 머리말을 읽으면 요청이 늘어난다
  const boardQuery: UseQueryResult<Board, Error> = useGetBoard();
  const role: string = ROLES.some((found: Role) => found.key === searchParams.get("role")) ? searchParams.get("role") as string : ALL;
  const items: SubMenuItem[] = [[ALL, "전체"] as const, ...ROLES.map((found: Role) => [found.key, found.name] as const)]
    .map(([key, label]): SubMenuItem => ({ to: key === ALL ? "?" : `?role=${key}`, label: label, isActive: (): boolean => role === key }));

  const runs: Map<number, WorkflowRun> = new Map((boardQuery.data?.runs ?? []).map((run: WorkflowRun) => [run.id, run]));
  const showPeriodic: boolean = searchParams.get("periodic") === "1";
  const files: LogFile[] = (logsQuery.data?.files ?? []).filter((file: LogFile) =>
    role === ALL ? showPeriodic || !PERIODIC_ROLES.includes(file.role) : file.role === role);
  const summaries: Map<string, LogSummary | null | undefined> = useGetLogSummaries(files);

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
            {showPeriodic ? "몇 분마다 도는 착수·지켜보기·정리도 함께 보여요. " : "몇 분마다 도는 착수·지켜보기·정리는 숨겼어요. 각 탭에서 볼 수 있어요. "}
            <Link to={showPeriodic ? "?" : "?periodic=1"}>{showPeriodic ? "숨기기" : "함께 보기"}</Link>
          </p>
        )
        : null}
      {logsQuery.isPending ? <QueryLoading /> : null}
      {logsQuery.isLoadingError ? <QueryErrorNotice error={logsQuery.error} /> : null}
      <RefetchFailure isRefetchError={logsQuery.isRefetchError} />
      {logsQuery.data === undefined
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
                    <th scope="col">크기</th>
                    <th scope="col"><span className="sr-only">동작</span></th>
                  </tr>
                </thead>
                <tbody>
                  {files.map((file: LogFile) => (
                    <LogRow key={`${file.role}/${runKeyOf(file)}`} file={file} run={runs.get(file.runId)}>
                      <ResultCell isTarget={summaries.has(logPathOf(file, "log"))} summary={summaries.get(logPathOf(file, "log"))} />
                    </LogRow>
                  ))}
                </tbody>
              </table>
              {files.length === 0
                ? <div className={styles.empty}><p>{roleName(role)} 역할의 로그가 아직 없어요.</p></div>
                : null}
            </div>
          )}
    </section>
  );
}
