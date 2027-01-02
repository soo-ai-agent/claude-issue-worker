import { parseIssueNumber } from "@/config/dashboard";
import type { LogHeader, LogLine, LogTarget } from "@/features/logs/types";
import type { LogFile } from "@/types/shared";

const DID_START: string = " did=";
// 예: 「\x1b[32m」
const ANSI_PATTERN: RegExp = /\x1b\[[0-9;?]*[A-Za-z]/g;
// 예: 「issue#5」, 「Claude test PR #10」
const TARGET_PATTERN: RegExp = /(issue|pr) ?#(\d+)\s*$/i;
// 예: 「<!-- claude-run:77 -->」
const RUN_MARK_PATTERN: RegExp = /claude-run:(\d+)/;
// 예: 「…/actions/runs/88」
const RUN_URL_PATTERN: RegExp = /\/actions\/runs\/(\d+)/;
// 예: 「|---|---:|」
const TABLE_RULE_PATTERN: RegExp = /^\|(\s*:?-{3,}:?\s*\|)+\s*$/;

// ponytail: 낱말로 고르는 어림 규칙이라 오류가 아닌 줄도 오류로 셀 수 있다
const ERROR_PATTERNS: RegExp[] = [
  /⚠|❌/,
  // 「테스트 실패」. 「0개 실패」, 「실패 0」, 「실패 원인」, 「실패가 없었어요」는 오류가 아니다
  /(?<!\b0개?\s?)실패(?!\s*:?\s*0\b|\s*원인|[가는도]?\s*없)/,
  // 「TypeError: x」. 「0 errors」는 오류가 아니다
  /(?<!\b0 )error/i,
  // 「fatal: no repo」
  /\bfatal\b/i,
];

export function makeLatestLogMap(files: readonly LogFile[]): Map<number, LogFile> {
  const latestLogs: Map<number, LogFile> = new Map<number, LogFile>();
  for (const file of files) {
    const old: LogFile | undefined = latestLogs.get(file.runId);
    if (old === undefined || old.attempt < file.attempt) {
      latestLogs.set(file.runId, file);
    }
  }
  return latestLogs;
}

// 엔진의 shared/save-run-log 는 모든 로그의 첫 줄에 머리말을 적는다
export function readLogLines(text: string): string[] {
  const plainText: string = text.replace(ANSI_PATTERN, "").replace(/\n$/, "");
  const [, ...lines]: string[] = plainText.split("\n");
  return lines.map(removeOverwrittenText);
}

// git 과 npm 은 \r 로 같은 줄을 덮어쓰므로 터미널처럼 마지막 글만 남긴다
function removeOverwrittenText(line: string): string {
  const trimmed: string = line.replace(/\r+$/, "");
  return trimmed.slice(trimmed.lastIndexOf("\r") + 1);
}

// 예: 「# claude-log role=work run=42 attempt=1 target=issue#5 issue=5 status=success started=… finished=… did=…」
// PR 의 이슈를 모르면 issue 가 없고, 한 일을 남기지 않았으면 did 가 없다
export function parseHeader(text: string): LogHeader {
  const [firstLine]: string[] = text.split("\n", 1);
  const [fieldText, ...doneTexts]: string[] = firstLine.split(DID_START);
  const pairs: [string, string][] = fieldText.split(" ").map((field: string): [string, string] => {
    const [name, value]: string[] = field.split("=");
    return [name, value];
  });
  const { target, issue = "", status, started, finished }: Record<string, string> = Object.fromEntries(pairs);
  return { target, issue: parseIssueNumber(issue), status, started, finished, doneText: doneTexts.join(DID_START) };
}

export function makeLogLines(lines: readonly string[]): LogLine[] {
  return lines.map((text: string, index: number): LogLine => {
    // 「| 사례 | 실패한 채점 |」 같은 표 머리말은 오류가 아니다
    const nextText: string = lines[index + 1] ?? "";
    const isTableHead: boolean = text.startsWith("|") && TABLE_RULE_PATTERN.test(nextText);
    return { number: index + 1, text, isError: isErrorLine(text) && !isTableHead };
  });
}

function isErrorLine(line: string): boolean {
  // node --test 의 통과 줄(✔)은 테스트 제목에 error 가 들어 있어도 오류가 아니다
  if (line.startsWith("✔")) {
    return false;
  }
  return ERROR_PATTERNS.some((pattern: RegExp): boolean => pattern.test(line));
}

export function countErrorLines(lines: readonly LogLine[]): number {
  return lines.filter((line: LogLine): boolean => line.isError).length;
}

export function filterLines(lines: readonly LogLine[], query: string, isOnlyErrors: boolean): LogLine[] {
  const searchText: string = query.trim().toLowerCase();
  return lines.filter((line: LogLine): boolean => {
    if (isOnlyErrors && !line.isError) {
      return false;
    }
    return line.text.toLowerCase().includes(searchText);
  });
}

export function parseTarget(value: string): LogTarget | null {
  const match: RegExpExecArray | null = TARGET_PATTERN.exec(value);
  if (match === null) {
    return null;
  }
  const kind: "issue" | "pr" = match[1].toLowerCase() === "issue" ? "issue" : "pr";
  return { kind, number: Number(match[2]) };
}

export function readRunId(text: string): number | null {
  // 「바뀐 코드」 아래는 저장소의 글이라 다른 실행 주소가 섞일 수 있어 읽지 않는다
  const [ownText]: string[] = text.split("\n## 바뀐 코드\n");
  const match: RegExpExecArray | null = RUN_MARK_PATTERN.exec(ownText) ?? RUN_URL_PATTERN.exec(ownText);
  return match === null ? null : Number(match[1]);
}

export function makeSizeText(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kilobytes: number = bytes / 1024;
  if (kilobytes < 1024) {
    return `${kilobytes.toFixed(1)} KB`;
  }
  return `${(kilobytes / 1024).toFixed(1)} MB`;
}

export function makeSpentTimeText(startMs: number, endMs: number): string {
  const seconds: number = Math.max(0, Math.round((endMs - startMs) / 1000));
  const minutes: number = Math.floor(seconds / 60);
  return minutes === 0 ? `${seconds}초` : `${minutes}분 ${seconds % 60}초`;
}
