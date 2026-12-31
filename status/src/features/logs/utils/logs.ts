import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogLine } from "@/features/logs/types/log-line";
import type { LogTarget } from "@/features/logs/types/log-target";
import type { LogFile } from "@/types/log-file";

const HEADER_START: string = "# claude-log ";
const DID_START: string = " did=";
// 예: 「\x1b[32m」
const ANSI_PATTERN: RegExp = /\x1b\[[0-9;?]*[A-Za-z]/g;
const ISSUE_NUMBER_PATTERN: RegExp = /^[1-9]\d{0,8}$/;
// 예: 「123-2」
const RUN_KEY_PATTERN: RegExp = /^(\d+)-(\d+)$/;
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

export interface RunKey {
  runId: number;
  attempt: number;
}

export function parseRunKey(value: string): RunKey | null {
  const match: RegExpExecArray | null = RUN_KEY_PATTERN.exec(value);
  return match === null ? null : { runId: Number(match[1]), attempt: Number(match[2]) };
}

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

export interface ParsedLog {
  header: LogHeader | null;
  lines: string[];
}

export function parseLog(text: string): ParsedLog {
  const plainText: string = text.replace(ANSI_PATTERN, "").replace(/\n$/, "");
  const lines: string[] = plainText.split("\n").map(removeOverwrittenText);
  const firstLine: string = lines[0];
  if (!firstLine.startsWith(HEADER_START)) {
    return { header: null, lines };
  }
  return { header: parseHeaderLine(firstLine), lines: lines.slice(1) };
}

export function parseHeader(text: string): LogHeader | null {
  const [firstLine] = text.split("\n", 1);
  return parseLog(firstLine).header;
}

// git 과 npm 은 \r 로 같은 줄을 덮어쓰므로 터미널처럼 마지막 글만 남긴다
function removeOverwrittenText(line: string): string {
  const trimmed: string = line.replace(/\r+$/, "");
  return trimmed.slice(trimmed.lastIndexOf("\r") + 1);
}

function parseHeaderLine(line: string): LogHeader {
  // did 문장에는 빈칸이 있어 머리말 맨 끝에 온다
  // 예: 「# claude-log role=work run=42 attempt=1 target=issue#5 status=success started=… finished=… did=…」
  let fieldText: string = line;
  let doneText: string = "";
  const didIndex: number = line.indexOf(DID_START);
  if (didIndex !== -1) {
    fieldText = line.slice(0, didIndex);
    doneText = line.slice(didIndex + DID_START.length).trim();
  }
  const fields: Partial<Record<string, string>> = readHeaderFields(fieldText.slice(HEADER_START.length));
  const target: string = fields.target ?? "-";
  const hasIssue: boolean = ISSUE_NUMBER_PATTERN.test(fields.issue ?? "");
  return {
    role: fields.role ?? "",
    runId: Number(fields.run ?? 0),
    attempt: Number(fields.attempt ?? 1),
    target: target === "-" ? null : target,
    issue: hasIssue ? Number(fields.issue) : null,
    status: fields.status ?? "",
    started: fields.started ?? "",
    finished: fields.finished ?? "",
    doneText: doneText === "" ? null : doneText,
  };
}

function readHeaderFields(text: string): Partial<Record<string, string>> {
  const fields: Partial<Record<string, string>> = {};
  for (const part of text.split(" ")) {
    const equalIndex: number = part.indexOf("=");
    if (equalIndex > 0) {
      fields[part.slice(0, equalIndex)] = part.slice(equalIndex + 1);
    }
  }
  return fields;
}

export function makeLogLines(lines: readonly string[]): LogLine[] {
  return lines.map((text: string, index: number) => {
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

export function parseTarget(value: string | null): LogTarget | null {
  const match: RegExpExecArray | null = TARGET_PATTERN.exec(value ?? "");
  if (match === null) {
    return null;
  }
  const kind: "issue" | "pr" = match[1].toLowerCase() === "issue" ? "issue" : "pr";
  return { kind, number: Number(match[2]) };
}

export function readRunId(text: string | null): number | null {
  if (text === null) {
    return null;
  }
  // 「바뀐 코드」 아래는 저장소의 글이라 다른 실행 주소가 섞일 수 있어 읽지 않는다
  const [ownText] = text.split("\n## 바뀐 코드\n");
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
