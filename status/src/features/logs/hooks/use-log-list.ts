import { type QueryClient, type UseQueryResult, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { RoleKey } from "@/config/engine";
import { type ChangeRun, useChangeRun } from "@/features/logs/hooks/use-change-run";
import { useGetLogRuns } from "@/features/logs/hooks/use-get-log-runs";
import { useGetLogTexts } from "@/features/logs/hooks/use-get-log-texts";
import { useGetLogs } from "@/features/logs/hooks/use-get-logs";
import { ALL_ROLES, type LogFilter, useLogFilter } from "@/features/logs/hooks/use-log-filter";
import { type LogIssues, useLogIssues } from "@/features/logs/hooks/use-log-issues";
import type { LogDay } from "@/features/logs/types/log-day";
import type { LogFileResult } from "@/features/logs/types/log-file-result";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogListDay } from "@/features/logs/types/log-list-day";
import type { LogListItem } from "@/features/logs/types/log-list-item";
import type { LogRow } from "@/features/logs/types/log-row";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import { parseHeader, parseLog } from "@/features/logs/utils/logs";
import { type LogTextRead, type RowSummaries, rowSummariesOf } from "@/features/logs/utils/row-summaries";
import { type CreatedPull, createdPullOf } from "@/features/logs/utils/base-issue";
import { targetKeyOf } from "@/features/logs/utils/log-target";
import { NO_DAY_LABEL, filterRowsByTarget, groupRowsByDay, isChangeableRun, isPeriodicRole, isUnreadRow, logRowsOf, mergeRowsByRun, rowsMaybeForTarget, rowsOfRunsWithoutLog } from "@/features/logs/utils/rows";
import { issueNumbersOf, summaryTargets } from "@/features/logs/utils/summary";
import { logPathOf, logTextOptions } from "@/lib/github/logs";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { LogFile } from "@/types/log-file";
import type { LogList } from "@/types/log-list";
import { StatusTone } from "@/types/status-tone";
import { type RunStatus, statusOfRun } from "@/utils/run-status";

// ponytail: 요약하려면 로그 원문이 있어야 해요. 행마다 읽으면 요청이 늘어서 처음에는 SUMMARY_ROWS 개만 읽고,
// 사람이 「더 읽기」를 누를 때마다 MORE_SUMMARY_ROWS 개씩 더 읽어요.
// 로그는 바뀌지 않아 한 번 읽으면 다시 안 읽고, 보기 화면과 같은 캐시를 써요
const SUMMARY_ROWS: number = 30;
// 착수·지켜보기·정리 로그는 몇 줄(1KB 안)이라 더 읽어요
const PERIODIC_SUMMARY_ROWS: number = 40;
const MORE_SUMMARY_ROWS: number = 30;

export type LogListBody =
  // 로그 목록이나 실행 목록을 아직 못 받았다. 실행 목록이 와야 시각과 상태를 알아요
  | { readonly status: "pending" }
  | {
    readonly status: "success";
    // 로그가 하나도 없는지. 로그가 없는 실행만 있으면 안내를 작게 그려요
    readonly hasNoLogs: boolean;
    readonly isNoLogsCompact: boolean;
    // 표를 그릴지. 로그도 실행도 없으면 그리지 않아요
    readonly hasTable: boolean;
    // GitHub 이 트리를 잘라 줘서 오래된 로그가 빠졌는지
    readonly isTruncated: boolean;
    readonly rowCount: number;
    readonly runningCount: number;
    readonly failedCount: number;
    readonly days: readonly LogListDay[];
    // 한 일을 아직 읽지 않은 로그 수
    readonly unreadCount: number;
  };

export interface LogListView {
  readonly role: string;
  readonly hasTarget: boolean;
  // 대상으로 거를 때 아직 대상을 확인하는 중인 로그 수. 받는 중이면 0
  readonly unknownCount: number;
  // 처음 받는 중인지. 로그 목록이 실패했으면 아니에요
  readonly isLoading: boolean;
  // 한 번도 받지 못하고 실패했으면 그 오류
  readonly logsError: Error | null;
  readonly runsError: Error | null;
  readonly isRefetchError: boolean;
  readonly changeRun: ChangeRun;
  readonly body: LogListBody;
  readonly readMore: () => void;
}

/** 요약 hook 이 이미 읽어 캐시에 둔 원문이에요. 아직 안 읽었으면 undefined 예요. */
function cachedTextOf(queryClient: QueryClient, file: LogFile): string | undefined {
  // ponytail: 원문을 다 읽으면 다시 그려지므로 그때 캐시에서 꺼내요. 따로 구독하지 않아 요청이 늘지 않아요
  return queryClient.getQueryData(logTextOptions(logPathOf(file, "log")).queryKey);
}

/**
 * 닫힌 PR 은 보드에 없어요. 일꾼 로그의 「PR #18 생성됨 (claude/issue-17 → main)」 줄로 PR 과 이슈를 이어요.
 * 캐시에 둔 원문만 봐요. 로그의 대상이 그 이슈일 때만 믿어요.
 */
function createdPullsOf(queryClient: QueryClient, files: readonly LogFile[]): Map<number, number> {
  const issues: Map<number, number> = new Map();
  for (const file of files) {
    const text: string | undefined = file.role === RoleKey.WORK ? cachedTextOf(queryClient, file) : undefined;
    const created: CreatedPull | null = text === undefined ? null : createdPullOf(text);
    if (text !== undefined && created !== null && parseHeader(text)?.target === `issue#${created.issue}`) {
      issues.set(created.pull, created.issue);
    }
  }
  return issues;
}

export function useLogList(): LogListView {
  const filter: LogFilter = useLogFilter();
  const queryClient: QueryClient = useQueryClient();
  const issues: LogIssues = useLogIssues();
  const logsQuery: UseQueryResult<LogList, Error> = useGetLogs();
  const runsQuery: UseQueryResult<Map<number, WorkflowRun>, Error> = useGetLogRuns();
  const changeRun: ChangeRun = useChangeRun();
  // 「한 일 더 읽기」를 누른 만큼 더 읽는 줄 수
  const [moreSummaries, setMoreSummaries] = useState<number>(0);

  const isAll: boolean = filter.role === ALL_ROLES;
  const allFiles: readonly LogFile[] = logsQuery.data?.files ?? [];
  const targetKey: string | null = filter.target === null ? null : targetKeyOf(filter.target);
  // 일꾼 로그는 다른 역할 탭에서도 PR 을 이슈와 이어 줘요
  const createdPulls: Map<number, number> = createdPullsOf(queryClient, allFiles);

  function isShownRole(role: string): boolean {
    return isAll ? filter.showPeriodic || !isPeriodicRole(role) : role === filter.role;
  }

  function issueOfPull(pullNumber: number): number | null {
    return issues.issueOfPull(pullNumber) ?? createdPulls.get(pullNumber) ?? null;
  }

  function headerOf(file: LogFile): LogHeader | null {
    const text: string | undefined = cachedTextOf(queryClient, file);
    return text === undefined ? null : parseHeader(text);
  }

  function readMore(): void {
    setMoreSummaries((previous: number): number => previous + MORE_SUMMARY_ROWS);
  }

  const files: LogFile[] = allFiles.filter((file: LogFile): boolean => isShownRole(file.role));
  const logRows: LogRow[] = logRowsOf(files, runsQuery.data ?? new Map(), headerOf, isAll, issueOfPull);
  // 로그가 없는 실행(도는 중이거나 엔진이 로그를 못 올린 실행)도 같은 목록에 넣어요. 착수 워크플로의 실행은 착수 탭에서 보여요
  const runRows: LogRow[] = rowsOfRunsWithoutLog(runsQuery.data?.values() ?? [], allFiles, isAll, issueOfPull)
    .filter((row: LogRow): boolean => isShownRole(row.role));
  const allRows: LogRow[] = mergeRowsByRun(logRows, runRows);
  // 거를 때는 남을 줄과 대상을 아직 모르는 줄의 머리말을 읽어요. 요약도 거른 줄에서 골라요
  // ponytail: 처음에는 SUMMARY_ROWS 개만 읽어요. 읽어서 대상이 다른 줄은 빠지고 다음 줄을 읽어요
  const candidates: LogRow[] = rowsMaybeForTarget(allRows, targetKey);
  const summaryFiles: LogFile[] = summaryTargets(
    candidates.flatMap((row: LogRow): readonly LogFile[] => row.files),
    SUMMARY_ROWS + moreSummaries,
    PERIODIC_SUMMARY_ROWS + moreSummaries,
  );
  const textQueries: UseQueryResult<string, Error>[] = useGetLogTexts(summaryFiles.map((file: LogFile): string => logPathOf(file, "log")));
  const summaries: RowSummaries = rowSummariesOf(summaryFiles.map((file: LogFile, index: number): LogTextRead =>
    ({ path: logPathOf(file, "log"), role: file.role, text: textQueries[index].data, isError: textQueries[index].isError })));

  function resultOf(file: LogFile): LogFileResult {
    const path: string = logPathOf(file, "log");
    return { file: file, isSummaryTarget: summaries.has(path), summary: summaries.get(path) };
  }

  /** 주기 점검 줄이 다룬 이슈 번호예요. 캐시에 둔 원문에서 읽어 요청이 늘지 않아요. */
  function periodicIssuesOf(row: LogRow): number[] {
    return issueNumbersOf(row.files.flatMap((file: LogFile): string[] => {
      const text: string | undefined = cachedTextOf(queryClient, file);
      return text === undefined ? [] : parseLog(text).lines;
    }));
  }

  function filterSearchOf(row: LogRow): string | null {
    if (row.target === null) {
      return null;
    }
    // 기반 이슈가 먼저예요. PR 로 돈 테스터·리뷰어 줄도 그 이슈의 로그로 걸러요
    const target: LogRowTarget = row.issue === null ? row.target : { kind: "issue", number: row.issue };
    return filter.searchWith("target", targetKeyOf(target));
  }

  function itemOf(row: LogRow): LogListItem {
    return {
      row: row,
      issueTitle: row.issue === null ? null : issues.titleOf(row.issue),
      filterSearch: filterSearchOf(row),
      periodicIssues: row.target === null && row.isPeriodic ? periodicIssuesOf(row) : [],
      results: row.files.map(resultOf),
      canChangeRun: row.run !== null && row.isLatestAttempt && isChangeableRun(row.run),
    };
  }

  function dayOf(day: LogDay): LogListDay {
    // 시각·상태·대상을 모두 모르는 줄은 「날짜 모름」 아래 한 줄로 접어요
    const unreadRows: LogRow[] = day.label === NO_DAY_LABEL ? day.rows.filter(isUnreadRow) : [];
    return {
      label: day.label,
      items: day.rows.filter((row: LogRow): boolean => !unreadRows.includes(row)).map(itemOf),
      unreadRowCount: unreadRows.length,
      unreadFiles: unreadRows.flatMap((row: LogRow): readonly LogFile[] => row.files),
    };
  }

  const isPending: boolean = logsQuery.isPending || runsQuery.isPending;
  const rows: LogRow[] = filterRowsByTarget(allRows, targetKey);
  // 머리말을 읽고도 대상이 없는 로그(스킬 채점)는 더 기다릴 게 없어 세지 않아요
  const unknownCount: number = targetKey === null || isPending
    ? 0
    : candidates.filter((row: LogRow): boolean =>
      row.target === null && row.files.some((file: LogFile): boolean => summaries.get(logPathOf(file, "log")) === undefined)).length;
  const statuses: RunStatus[] = rows.flatMap((row: LogRow): RunStatus[] => row.state === null ? [] : [statusOfRun(row.state)]);

  return {
    role: filter.role,
    hasTarget: filter.target !== null,
    unknownCount: unknownCount,
    isLoading: isPending && !logsQuery.isLoadingError,
    logsError: logsQuery.isLoadingError ? logsQuery.error : null,
    runsError: runsQuery.isLoadingError ? runsQuery.error : null,
    isRefetchError: logsQuery.isRefetchError || runsQuery.isRefetchError,
    changeRun: changeRun,
    body: logsQuery.data === undefined || runsQuery.isPending
      ? { status: "pending" }
      : {
        status: "success",
        hasNoLogs: logsQuery.data.files.length === 0,
        isNoLogsCompact: allRows.length > 0,
        hasTable: allRows.length > 0 || logsQuery.data.files.length > 0,
        isTruncated: logsQuery.data.truncated,
        rowCount: rows.length,
        runningCount: statuses.filter((status: RunStatus): boolean => !status.isFinished).length,
        failedCount: statuses.filter((status: RunStatus): boolean => status.tone === StatusTone.FAILED).length,
        days: groupRowsByDay(rows).map(dayOf),
        unreadCount: rows.flatMap((row: LogRow): readonly LogFile[] => row.files)
          .filter((file: LogFile): boolean => !summaries.has(logPathOf(file, "log"))).length,
      },
    readMore: readMore,
  };
}
