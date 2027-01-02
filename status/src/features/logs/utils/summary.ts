import { RoleKey } from "@/config/engine";
import { parseHeader, readLogLines } from "@/features/logs/utils/logs";
import { makeClaudeSummary, makeEvalDoneText, makeWorkspaceDoneText } from "@/features/logs/utils/role-summary/claude";
import { makeCleanupDoneText, makeCleanupSummary } from "@/features/logs/utils/role-summary/cleanup";
import { makeDispatchDoneText, makeDispatchSummary } from "@/features/logs/utils/role-summary/dispatch";
import { makeReviewerDoneText, makeReviewerSummary } from "@/features/logs/utils/role-summary/reviewer";
import { type RoleSummary, getLastLine, readValues } from "@/features/logs/utils/role-summary/shared";
import { makeTesterDoneText, makeTesterSummary } from "@/features/logs/utils/role-summary/tester";
import { makeWatchDoneText, makeWatchSummary } from "@/features/logs/utils/role-summary/watch";
import { makeWorkerDoneText, makeWorkerSummary } from "@/features/logs/utils/role-summary/worker";
import { isPeriodicRole } from "@/features/logs/utils/rows";
import type { LogSummary } from "@/features/logs/types";

const SUMMARY_MAKERS: Record<RoleKey, (lines: readonly string[]) => RoleSummary> = {
  [RoleKey.WORK]: makeWorkerSummary,
  [RoleKey.TEST]: makeTesterSummary,
  [RoleKey.REVIEW]: makeReviewerSummary,
  [RoleKey.DISPATCH]: makeDispatchSummary,
  [RoleKey.WATCH]: makeWatchSummary,
  [RoleKey.CLEANUP]: makeCleanupSummary,
  [RoleKey.EVAL]: makeClaudeSummary,
  [RoleKey.WORKSPACE]: makeClaudeSummary,
};

const DONE_TEXT_MAKERS: Record<RoleKey, (lines: readonly string[]) => string> = {
  [RoleKey.WORK]: makeWorkerDoneText,
  [RoleKey.TEST]: makeTesterDoneText,
  [RoleKey.REVIEW]: makeReviewerDoneText,
  [RoleKey.DISPATCH]: makeDispatchDoneText,
  [RoleKey.WATCH]: makeWatchDoneText,
  [RoleKey.CLEANUP]: makeCleanupDoneText,
  [RoleKey.EVAL]: makeEvalDoneText,
  [RoleKey.WORKSPACE]: makeWorkspaceDoneText,
};

export function readLogSummary(text: string, role: RoleKey): LogSummary {
  const lines: string[] = readLogLines(text);
  return { ...makeLogSummary(role, lines), doneText: parseHeader(text).doneText || makeDoneText(role, lines) };
}

export function makeLogSummary(role: RoleKey, lines: readonly string[]): Omit<LogSummary, "doneText"> {
  const { facts, handoff }: RoleSummary = SUMMARY_MAKERS[role](lines);
  return { facts, handoff, isLastLogLine: handoff !== "" && handoff === getLastLine(lines) };
}

export function makeDoneText(role: RoleKey, lines: readonly string[]): string {
  return DONE_TEXT_MAKERS[role](lines);
}

// 예: 「issue #17: 착수해요」, 「PR #9: 이슈 #3 가 닫혀 닫고 브랜치 claude/issue-3 를 지웠어요」
const ISSUE_NUMBER_PATTERN: RegExp = /(?:^issue|이슈) #(\d+)/;

export function readIssueNumbers(lines: readonly string[]): number[] {
  const handledLines: string[] = lines.filter((line: string): boolean => !line.includes("건너뜀") && !line.includes("그대로 둬요"));
  const numbers: number[] = readValues(handledLines, ISSUE_NUMBER_PATTERN).map(Number);
  return [...new Set(numbers)].sort((left: number, right: number): number => left - right);
}

export function pickSummaryFiles<T extends { role: string }>(files: readonly T[], max: number, periodicMax: number): T[] {
  const normalFiles: T[] = files.filter((file: T): boolean => !isPeriodicRole(file.role));
  const periodicFiles: T[] = files.filter((file: T): boolean => isPeriodicRole(file.role));
  return [...normalFiles.slice(0, max), ...periodicFiles.slice(0, periodicMax)];
}
