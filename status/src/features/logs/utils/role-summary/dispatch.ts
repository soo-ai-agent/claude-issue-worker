import { type RoleSummary, findLastMatch, findLastValue, getLastLine, readValues } from "@/features/logs/utils/role-summary/shared";
import type { LogFact } from "@/features/logs/types/log-fact";
import { StatusTone } from "@/types/status-tone";

// 예: 「issue #7: 착수해요」, 옛 로그는 「issue #7 착수」
const STARTED_ISSUE_PATTERN: RegExp = /^issue #(\d+):? 착수/;
// 예: 「검사 3건, 착수 1건, 질문 1건」
const TOTAL_PATTERN: RegExp = /^검사 (\d+)건, 착수 (\d+)건, 질문 (\d+)건/;
const CHECKED_COUNT_PATTERN: RegExp = /^검사 (\d+)건/;
// 예: 「claude 라벨이 붙은 열린 이슈 0개를 봐요」
const CHECK_START_PATTERN: RegExp = /이슈 \d+개를 봐요/;
// 예: 「issue #10: 건너뜀 — 이미 PR 이 있어요」
// 「건너뜀 — 완료 기준이 없어 질문했어요」는 질문 수로 따로 세므로 뺀다
const SKIPPED_PATTERN: RegExp = /건너뜀(?! — 완료 기준이 없어 질문)/;

const MAX_LISTED_ISSUES: number = 2;

export function makeDispatchSummary(lines: readonly string[]): RoleSummary {
  const total: RegExpExecArray | null = findLastMatch(lines, TOTAL_PATTERN);
  const startedIssues: string[] = readValues(lines, STARTED_ISSUE_PATTERN);
  const startedCount: number = total === null ? startedIssues.length : Number(total[2]);
  const askedCount: number = total === null ? countAsked(lines) : Number(total[3]);
  const skippedCount: number = lines.filter((line: string): boolean => SKIPPED_PATTERN.test(line)).length;

  const facts: LogFact[] = [];
  if (total !== null) {
    facts.push({ label: "검사", value: `${total[1]}건`, tone: StatusTone.IDLE });
  }
  facts.push(
    {
      label: "착수",
      value: `${startedCount}건`,
      tone: startedCount > 0 ? StatusTone.OK : StatusTone.IDLE,
    },
    { label: "건너뜀", value: `${skippedCount}건`, tone: StatusTone.IDLE },
    { label: "질문", value: `${askedCount}건`, tone: StatusTone.IDLE },
  );

  const results: string[] = [];
  if (startedIssues.length > 0 && startedIssues.length <= MAX_LISTED_ISSUES) {
    results.push(`이슈 ${joinIssueNumbers(startedIssues)} 착수`);
  } else if (startedCount > 0) {
    results.push(`착수 ${startedCount}건`);
  }
  if (skippedCount > 0) {
    results.push(`건너뜀 ${skippedCount}건`);
  }
  if (askedCount > 0) {
    results.push(`질문 ${askedCount}건`);
  }
  if (results.length > 0) {
    return { facts, handoff: results.join(" · ") };
  }

  const hasChecked: boolean = total !== null || lines.some((line: string): boolean => CHECK_START_PATTERN.test(line));
  return { facts, handoff: hasChecked ? "맡을 이슈 없음" : getLastLine(lines) };
}

function countAsked(lines: readonly string[]): number {
  return lines.filter((line: string): boolean => line.includes("질문했어요")).length;
}

function joinIssueNumbers(issueNumbers: readonly string[]): string {
  return issueNumbers.map((issueNumber: string): string => `#${issueNumber}`).join(", ");
}

export function makeDispatchDoneText(lines: readonly string[]): string {
  const sentences: string[] = [];
  const startedIssues: string[] = readValues(lines, STARTED_ISSUE_PATTERN);
  if (startedIssues.length > 0) {
    sentences.push(`이슈 ${joinIssueNumbers(startedIssues)} 를 일꾼에게 맡겼어요.`);
  }
  const askedCount: number = countAsked(lines);
  if (askedCount > 0) {
    sentences.push(`이슈 ${askedCount}개에 완료 기준을 물었어요.`);
  }
  if (sentences.length > 0) {
    return sentences.join(" ");
  }

  const checkedCount: string | null = findLastValue(lines, CHECKED_COUNT_PATTERN);
  if (checkedCount === null) {
    return "";
  }
  if (checkedCount === "0") {
    return "맡길 이슈가 없었어요.";
  }
  return `이슈 ${checkedCount}개를 살펴봤지만 새로 맡길 것은 없었어요.`;
}
