import { RoleKey } from "@/config/engine";
import { parseLog, type ParsedLog } from "@/features/logs/utils/logs";
import { makeClaudeSummary, makeEvalDoneText, makeWorkspaceDoneText } from "@/features/logs/utils/role-summary/claude";
import { makeCleanupDoneText, makeCleanupSummary } from "@/features/logs/utils/role-summary/cleanup";
import { makeDispatchDoneText, makeDispatchSummary } from "@/features/logs/utils/role-summary/dispatch";
import { makeReviewerDoneText, makeReviewerSummary } from "@/features/logs/utils/role-summary/reviewer";
import { type RoleSummary, getLastLine, readValues } from "@/features/logs/utils/role-summary/shared";
import { makeTesterDoneText, makeTesterSummary } from "@/features/logs/utils/role-summary/tester";
import { makeWatchDoneText, makeWatchSummary } from "@/features/logs/utils/role-summary/watch";
import { makeWorkerDoneText, makeWorkerSummary } from "@/features/logs/utils/role-summary/worker";
import { isPeriodicRole } from "@/features/logs/utils/rows";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogSummary } from "@/features/logs/types/log-summary";

export function readLogSummary(text: string, fileRole: RoleKey): LogSummary {
  const { header, lines }: ParsedLog = parseLog(text);
  const role: string = header === null ? fileRole : header.role;
  return { ...makeLogSummary(role, lines), doneText: getDoneText(header, role, lines) };
}

export function makeLogSummary(role: string, lines: readonly string[]): Omit<LogSummary, "doneText"> {
  const { facts, handoff }: RoleSummary = makeRoleSummary(role, lines);
  return { facts, handoff, isLastLogLine: handoff !== "" && handoff === getLastLine(lines) };
}

function makeRoleSummary(role: string, lines: readonly string[]): RoleSummary {
  switch (role) {
    case RoleKey.WORK:
      return makeWorkerSummary(lines);
    case RoleKey.TEST:
      return makeTesterSummary(lines);
    case RoleKey.REVIEW:
      return makeReviewerSummary(lines);
    case RoleKey.DISPATCH:
      return makeDispatchSummary(lines);
    case RoleKey.WATCH:
      return makeWatchSummary(lines);
    case RoleKey.CLEANUP:
      return makeCleanupSummary(lines);
    default:
      return makeClaudeSummary(lines);
  }
}

export function getDoneText(header: LogHeader | null, role: string, lines: readonly string[]): string {
  return header?.doneText ?? makeDoneTextFromOldLog(role, lines);
}

function makeDoneTextFromOldLog(role: string, lines: readonly string[]): string {
  switch (role) {
    case RoleKey.WORK:
      return makeWorkerDoneText(lines);
    case RoleKey.TEST:
      return makeTesterDoneText(lines);
    case RoleKey.REVIEW:
      return makeReviewerDoneText(lines);
    case RoleKey.DISPATCH:
      return makeDispatchDoneText(lines);
    case RoleKey.WATCH:
      return makeWatchDoneText(lines);
    case RoleKey.CLEANUP:
      return makeCleanupDoneText(lines);
    case RoleKey.EVAL:
      return makeEvalDoneText(lines);
    case RoleKey.WORKSPACE:
      return makeWorkspaceDoneText(lines);
    default:
      return "";
  }
}

// 예: 「issue #17: 착수해요」, 「PR #9: 이슈 #3 가 닫혀 닫고 브랜치 claude/issue-3 를 지웠어요」
const ISSUE_NUMBER_PATTERN: RegExp = /(?:^issue|이슈) #(\d+)/;

export function readIssueNumbers(lines: readonly string[]): number[] {
  const handledLines: string[] = lines.filter((line: string): boolean => !line.includes("건너뜀") && !line.includes("그대로 둬요"));
  const numbers: number[] = readValues(handledLines, ISSUE_NUMBER_PATTERN).map(Number);
  return [...new Set(numbers)].sort((left: number, right: number): number => left - right);
}

// 주기 점검은 자주 돌아 다른 역할의 자리를 다 차지하므로 따로 센다
export function pickSummaryFiles<T extends { role: string }>(files: readonly T[], max: number, periodicMax: number): T[] {
  const normalFiles: T[] = files.filter((file: T): boolean => !isPeriodicRole(file.role));
  const periodicFiles: T[] = files.filter((file: T): boolean => isPeriodicRole(file.role));
  return [...normalFiles.slice(0, max), ...periodicFiles.slice(0, periodicMax)];
}
