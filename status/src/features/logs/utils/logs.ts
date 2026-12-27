// 로그 파일의 글을 읽는다. 첫 줄은 엔진이 붙인 머리말이고 그 아래가 역할이 찍은 출력이다
// 머리말의 예: 「# claude-log role=work run=42 attempt=1 target=issue#5 status=success started=… finished=… did=…」
import type { LogHeader, LogLine, LogTarget } from "@/features/logs/types";
import type { LogFile } from "@/types/shared";

const HEADER_START = "# claude-log ";
const DID_START = " did=";
// 터미널의 색 코드. 예: 「\x1b[32m」
const ANSI_PATTERN = /\x1b\[[0-9;?]*[A-Za-z]/g;
const ISSUE_NUMBER_PATTERN = /^[1-9]\d{0,8}$/;
// 마크다운 표의 둘째 줄. 예: 「|---|---:|」
const TABLE_RULE_PATTERN = /^\|(\s*:?-{3,}:?\s*\|)+\s*$/;

// ponytail: 낱말로 고르는 어림 규칙이라 오류가 아닌 줄도 오류로 셀 수 있다
const ERROR_PATTERNS = [
  /⚠|❌/,
  // 「테스트 실패」. 「0개 실패」, 「실패 0」, 「실패 원인」, 「실패가 없었어요」는 오류가 아니다
  /(?<!\b0개?\s?)실패(?!\s*:?\s*0\b|\s*원인|[가는도]?\s*없)/,
  // 「TypeError: x」. 「0 errors」는 오류가 아니다
  /(?<!\b0 )error/i,
  // 「fatal: no repo」
  /\bfatal\b/i,
];

interface RunKey {
  runId: number;
  attempt: number;
}

// 주소의 「123-2」를 실행 번호 123, 둘째 시도로 읽는다
export function parseRunKey(value: string): RunKey | null {
  const match = /^(\d+)-(\d+)$/.exec(value);
  return match === null ? null : { runId: Number(match[1]), attempt: Number(match[2]) };
}

export function makeLatestLogMap(files: LogFile[]): Map<number, LogFile> {
  const latestLogs = new Map<number, LogFile>();
  for (const file of files) {
    const old = latestLogs.get(file.runId);
    if (old === undefined || old.attempt < file.attempt) {
      latestLogs.set(file.runId, file);
    }
  }
  return latestLogs;
}

interface ParsedLog {
  header: LogHeader | null;
  lines: string[];
}

export function parseLog(text: string): ParsedLog {
  const plainText = text.replace(ANSI_PATTERN, "").replace(/\n$/, "");
  const lines = plainText.split("\n").map(removeOverwrittenText);
  const firstLine = lines[0];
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
  const trimmed = line.replace(/\r+$/, "");
  return trimmed.slice(trimmed.lastIndexOf("\r") + 1);
}

function parseHeaderLine(line: string): LogHeader {
  // 엔진이 쓰는 did 문장에는 빈칸이 있어 머리말 맨 끝에 온다
  let fieldText = line;
  let doneText = "";
  const didIndex = line.indexOf(DID_START);
  if (didIndex !== -1) {
    fieldText = line.slice(0, didIndex);
    doneText = line.slice(didIndex + DID_START.length).trim();
  }
  const fields = readHeaderFields(fieldText.slice(HEADER_START.length));
  const target = fields.target ?? "-";
  const hasIssue = ISSUE_NUMBER_PATTERN.test(fields.issue ?? "");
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

// 「role=work run=42」를 { role: "work", run: "42" } 로 바꾼다
function readHeaderFields(text: string): Partial<Record<string, string>> {
  const fields: Partial<Record<string, string>> = {};
  for (const part of text.split(" ")) {
    const equalIndex = part.indexOf("=");
    if (equalIndex > 0) {
      fields[part.slice(0, equalIndex)] = part.slice(equalIndex + 1);
    }
  }
  return fields;
}

export function makeLogLines(lines: string[]): LogLine[] {
  return lines.map((text, index) => {
    // 「| 사례 | 실패한 채점 |」 같은 표 머리말은 오류가 아니다
    const nextText = lines[index + 1] ?? "";
    const isTableHead = text.startsWith("|") && TABLE_RULE_PATTERN.test(nextText);
    return { number: index + 1, text, isError: isErrorLine(text) && !isTableHead };
  });
}

function isErrorLine(line: string): boolean {
  // node --test 의 통과 줄(✔)은 테스트 제목에 error 가 들어 있어도 오류가 아니다
  if (line.startsWith("✔")) {
    return false;
  }
  return ERROR_PATTERNS.some((pattern) => pattern.test(line));
}

export function countErrorLines(lines: LogLine[]): number {
  return lines.filter((line) => line.isError).length;
}

export function filterLines(lines: LogLine[], query: string, errorsOnly: boolean): LogLine[] {
  const searchText = query.trim().toLowerCase();
  return lines.filter((line) => {
    if (errorsOnly && !line.isError) {
      return false;
    }
    return line.text.toLowerCase().includes(searchText);
  });
}

// 「issue#5」, 「Claude test PR #10」 끝의 이슈나 PR 을 읽는다
export function parseTarget(value: string | null): LogTarget | null {
  const match = /(issue|pr) ?#(\d+)\s*$/i.exec(value ?? "");
  if (match === null) {
    return null;
  }
  const kind = match[1].toLowerCase() === "issue" ? "issue" : "pr";
  return { kind, number: Number(match[2]) };
}

// 코멘트에서 그것을 남긴 실행의 번호를 읽는다. 예: 「<!-- claude-run:77 -->」, 「…/actions/runs/88」
export function readRunId(text: string | null): number | null {
  if (text === null) {
    return null;
  }
  // 「바뀐 코드」 아래는 저장소의 글이라 다른 실행 주소가 섞일 수 있어 읽지 않는다
  const [ownText] = text.split("\n## 바뀐 코드\n");
  const match = /claude-run:(\d+)/.exec(ownText) ?? /\/actions\/runs\/(\d+)/.exec(ownText);
  return match === null ? null : Number(match[1]);
}

export function makeSizeText(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kilobytes = bytes / 1024;
  if (kilobytes < 1024) {
    return `${kilobytes.toFixed(1)} KB`;
  }
  return `${(kilobytes / 1024).toFixed(1)} MB`;
}
