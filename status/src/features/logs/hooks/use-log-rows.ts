// 로그 목록에 그릴 줄을 만든다. 로그 파일과 GitHub 의 실행 기록을 합쳐 실행마다 한 줄로 만들고, 위쪽 줄부터 로그 글을 읽어 요약을 붙인다
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";

import type { Role } from "@/config/engine";
import { makeIssueFinder, makePullIssueMap } from "@/features/logs/utils/base-issue";
import { parseHeader, parseLog } from "@/features/logs/utils/logs";
import {
  filterRowsByTarget,
  groupRowsByDay,
  isPeriodicRole,
  makeLogRows,
  makeRowsWithoutLog,
  mergeRowsByRun,
  pickRowsToRead,
} from "@/features/logs/utils/rows";
import { pickSummaryFiles, readIssueNumbers, readLogSummary } from "@/features/logs/utils/summary";
import { boardOptions } from "@/lib/github/board";
import { getLogFilePath, logTextOptions } from "@/lib/github/logs";
import type { LogListItem, LogRow, SummaryState } from "@/features/logs/types";
import type { WorkflowRun } from "@/types/github";
import type { LogFile } from "@/types/shared";

// 처음에 로그 글을 읽는 수
const READ_COUNT = 30;
const PERIODIC_READ_COUNT = 40;

interface LogRowsInput {
  files: LogFile[];
  runs: Map<number, WorkflowRun>;
  // 없으면 모든 역할
  role: Role | undefined;
  showPeriodic: boolean;
  // 예: 「issue#17」. 없으면 모든 대상
  targetKey: string | null;
  extraReadCount: number;
}

export function useLogRows(input: LogRowsInput) {
  const { files, runs, role, showPeriodic, targetKey, extraReadCount } = input;
  const queryClient = useQueryClient();
  const boardQuery = useQuery(boardOptions());

  // 이미 받은 로그 글. 아직 안 받았으면 빈 글이다
  function getReadText(file: LogFile): string {
    const options = logTextOptions(getLogFilePath(file, "log"));
    return queryClient.getQueryData(options.queryKey) ?? "";
  }

  const findIssueOnBoard = makeIssueFinder(boardQuery.data?.pullRequests ?? []);
  const issueByPull = makePullIssueMap(files, getReadText);

  function findIssueOfPull(pullNumber: number) {
    return findIssueOnBoard(pullNumber) ?? issueByPull.get(pullNumber) ?? null;
  }

  function isShownRole(roleKey: string) {
    if (role !== undefined) {
      return roleKey === role.key;
    }
    return showPeriodic || !isPeriodicRole(roleKey);
  }

  // 1. 로그가 있는 실행의 줄과 아직 로그가 없는 실행의 줄을 만들어 합친다
  const isAllRoles = role === undefined;
  const logRows = makeLogRows(
    files.filter((file) => isShownRole(file.role)),
    runs,
    (file) => parseHeader(getReadText(file)),
    isAllRoles,
    findIssueOfPull,
  );
  const runRows = makeRowsWithoutLog(runs.values(), files, isAllRoles, findIssueOfPull);
  const allRows = mergeRowsByRun(
    logRows,
    runRows.filter((row) => isShownRole(row.role)),
  );
  const rows = filterRowsByTarget(allRows, targetKey);

  // 2. 위쪽 줄부터 정한 수만큼 로그 글을 읽어 요약한다
  const rowsToRead = pickRowsToRead(allRows, targetKey);
  const filesToRead = pickSummaryFiles(
    rowsToRead.flatMap((row) => row.files),
    READ_COUNT + extraReadCount,
    PERIODIC_READ_COUNT + extraReadCount,
  );
  const textQueries = useQueries({
    queries: filesToRead.map((file) => logTextOptions(getLogFilePath(file, "log"))),
  });
  const stateByFile = new Map<LogFile, SummaryState>();
  filesToRead.forEach((file, index) => {
    stateByFile.set(file, makeSummaryState(file, textQueries[index]));
  });

  function getSummaryState(file: LogFile): SummaryState {
    return stateByFile.get(file) ?? { status: "unread" };
  }

  // 3. 줄마다 이슈 제목과 요약을 붙인다
  function makeItem(row: LogRow): LogListItem {
    const issue = boardQuery.data?.issues.find((found) => found.number === row.issue);
    return {
      row,
      issueTitle: issue?.title,
      periodicIssues: readPeriodicIssues(row),
      results: row.files.map((file) => ({ file, summaryState: getSummaryState(file) })),
    };
  }

  function readPeriodicIssues(row: LogRow) {
    if (!row.isPeriodic || row.target !== null) {
      return [];
    }
    return readIssueNumbers(row.files.flatMap((file) => parseLog(getReadText(file)).lines));
  }

  // 대상으로 거를 때, 대상을 모르는 줄은 로그를 다 읽어 봐야 그 대상의 줄인지 알 수 있다
  function isChecking(row: LogRow) {
    const statuses = row.files.map((file) => getSummaryState(file).status);
    return row.target === null && (statuses.includes("unread") || statuses.includes("pending"));
  }

  const shownFiles = rows.flatMap((row) => row.files);
  return {
    // 대상으로 거르기 전의 줄이 하나라도 있는지
    hasAnyRow: allRows.length > 0,
    rows,
    days: groupRowsByDay(rows).map((day) => ({
      label: day.label,
      items: day.rows.map(makeItem),
    })),
    checkingCount: targetKey === null ? 0 : rowsToRead.filter(isChecking).length,
    unreadCount: shownFiles.filter((file) => getSummaryState(file).status === "unread").length,
  };
}

function makeSummaryState(
  file: LogFile,
  textQuery: { data: string | undefined; isError: boolean },
): SummaryState {
  if (textQuery.data !== undefined) {
    return { status: "success", summary: readLogSummary(textQuery.data, file.role) };
  }
  return { status: textQuery.isError ? "error" : "pending" };
}
