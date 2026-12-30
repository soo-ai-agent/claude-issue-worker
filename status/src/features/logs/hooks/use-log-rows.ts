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
import type { IssueOfPull, LogListItem, LogRow, SummaryState } from "@/features/logs/types";
import type { WorkflowRun } from "@/types/github";
import type { LogFile } from "@/types/shared";

const READ_COUNT = 30;
const PERIODIC_READ_COUNT = 40;

interface LogRowsInput {
  files: LogFile[];
  runs: Map<number, WorkflowRun>;
  role: Role | undefined;
  isPeriodicShown: boolean;
  targetKey: string | null;
  extraReadCount: number;
}

export function useLogRows(input: LogRowsInput) {
  const { files, targetKey, extraReadCount } = input;
  const queryClient = useQueryClient();
  const boardQuery = useQuery(boardOptions());

  function getLoadedText(file: LogFile): string {
    const options = logTextOptions(getLogFilePath(file, "log"));
    return queryClient.getQueryData(options.queryKey) ?? "";
  }

  const findIssueOnBoard = makeIssueFinder(boardQuery.data?.pullRequests ?? []);
  const issueByPull = makePullIssueMap(files, getLoadedText);

  function findIssueOfPull(pullNumber: number) {
    return findIssueOnBoard(pullNumber) ?? issueByPull.get(pullNumber) ?? null;
  }

  const allRows = makeRowsOfShownRoles(input, getLoadedText, findIssueOfPull);
  const rows = filterRowsByTarget(allRows, targetKey);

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

  function makeItem(row: LogRow): LogListItem {
    const issue = boardQuery.data?.issues.find((found) => found.number === row.issue);
    return {
      row,
      issueTitle: issue?.title,
      periodicIssues: readPeriodicIssues(row, getLoadedText),
      results: row.files.map((file) => ({ file, summaryState: getSummaryState(file) })),
    };
  }

  function isChecking(row: LogRow) {
    const statuses = row.files.map((file) => getSummaryState(file).status);
    return row.target === null && (statuses.includes("unread") || statuses.includes("pending"));
  }

  const shownFiles = rows.flatMap((row) => row.files);
  return {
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

function makeRowsOfShownRoles(
  { files, runs, role, isPeriodicShown }: LogRowsInput,
  getText: (file: LogFile) => string,
  findIssueOfPull: IssueOfPull,
): LogRow[] {
  function isShownRole(roleKey: string) {
    if (role !== undefined) {
      return roleKey === role.key;
    }
    return isPeriodicShown || !isPeriodicRole(roleKey);
  }

  const isAllRoles = role === undefined;
  const logRows = makeLogRows(
    files.filter((file) => isShownRole(file.role)),
    runs,
    (file) => parseHeader(getText(file)),
    isAllRoles,
    findIssueOfPull,
  );
  const runRows = makeRowsWithoutLog(runs.values(), files, isAllRoles, findIssueOfPull);
  return mergeRowsByRun(
    logRows,
    runRows.filter((row) => isShownRole(row.role)),
  );
}

function readPeriodicIssues(row: LogRow, getText: (file: LogFile) => string): number[] {
  if (!row.isPeriodic || row.target !== null) {
    return [];
  }
  return readIssueNumbers(row.files.flatMap((file) => parseLog(getText(file)).lines));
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
