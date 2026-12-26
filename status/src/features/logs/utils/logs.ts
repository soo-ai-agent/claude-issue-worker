import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogLine } from "@/features/logs/types/log-line";
import type { LogTarget } from "@/features/logs/types/log-target";
import type { LogFile } from "@/types/log-file";

const HEADER_START: string = "# claude-log ";
const DID_START: string = " did=";
const ANSI_PATTERN: RegExp = /\x1b\[[0-9;?]*[A-Za-z]/g;
// ponytail: 낱말로 고르는 어림 규칙이라 오류가 아닌 줄도 오류로 셀 수 있다
const ERROR_PATTERN: RegExp = /⚠|❌|(?<!\b0개?\s?)실패(?!\s*:?\s*0\b|\s*원인|[가는도]?\s*없)|(?<!\b0 )error|\bfatal\b/i;
const TABLE_RULE_PATTERN: RegExp = /^\|(\s*:?-{3,}:?\s*\|)+\s*$/;

export interface RunKey {
  readonly runId: number;
  readonly attempt: number;
}

export function parseRunKey(value: string): RunKey | null {
  const match: RegExpExecArray | null = /^(\d+)-(\d+)$/.exec(value);
  return match === null ? null : { runId: Number(match[1]), attempt: Number(match[2]) };
}

export function makeLatestLogMap(files: readonly LogFile[]): Map<number, LogFile> {
  const latestLogs: Map<number, LogFile> = new Map();
  for (const file of files) {
    const old: LogFile | undefined = latestLogs.get(file.runId);
    if (old === undefined || old.attempt < file.attempt) {
      latestLogs.set(file.runId, file);
    }
  }
  return latestLogs;
}

export interface ParsedLog {
  readonly header: LogHeader | null;
  readonly lines: string[];
}

// git 과 npm 은 \r 로 같은 줄을 덮어쓰므로 터미널처럼 마지막 글만 남긴다
function removeOverwrittenText(line: string): string {
  const trimmed: string = line.replace(/\r+$/, "");
  return trimmed.slice(trimmed.lastIndexOf("\r") + 1);
}

function readHeaderFields(text: string): Record<string, string> {
  return Object.fromEntries(
    text.split(" ")
      .map((part: string): string[] => [part.slice(0, part.indexOf("=")), part.slice(part.indexOf("=") + 1)])
      .filter(([key]: string[]): boolean => key !== ""),
  );
}

function parseHeaderLine(line: string): LogHeader {
  // 엔진이 쓰는 did 문장에는 빈칸이 있어 머리말 맨 끝에 온다
  const didIndex: number = line.indexOf(DID_START);
  const fieldText: string = didIndex === -1 ? line : line.slice(0, didIndex);
  const doneText: string = didIndex === -1 ? "" : line.slice(didIndex + DID_START.length).trim();
  const fields: Record<string, string> = readHeaderFields(fieldText.slice(HEADER_START.length));
  return {
    role: fields.role ?? "",
    runId: Number(fields.run ?? 0),
    attempt: Number(fields.attempt ?? 1),
    target: fields.target === undefined || fields.target === "-" ? null : fields.target,
    issue: /^[1-9]\d{0,8}$/.test(fields.issue ?? "") ? Number(fields.issue) : null,
    status: fields.status ?? "",
    started: fields.started ?? "",
    finished: fields.finished ?? "",
    doneText: doneText === "" ? null : doneText,
  };
}

export function parseLog(text: string): ParsedLog {
  const lines: string[] = text.replace(ANSI_PATTERN, "").replace(/\n$/, "").split("\n").map(removeOverwrittenText);
  if (!lines[0].startsWith(HEADER_START)) {
    return { header: null, lines: lines };
  }
  return { header: parseHeaderLine(lines[0]), lines: lines.slice(1) };
}

export function parseHeader(text: string): LogHeader | null {
  return parseLog(text.split("\n", 1)[0]).header;
}

export function isErrorLine(line: string): boolean {
  // node --test 의 통과 줄(✔)은 테스트 제목에 error 가 들어 있어도 오류가 아니다
  return !line.startsWith("✔") && ERROR_PATTERN.test(line);
}

export function makeLogLines(lines: readonly string[]): LogLine[] {
  return lines.map((text: string, index: number): LogLine => {
    const isTableHead: boolean = text.startsWith("|") && TABLE_RULE_PATTERN.test(lines[index + 1] ?? "");
    return { number: index + 1, text: text, isError: isErrorLine(text) && !isTableHead };
  });
}

export function filterLines(lines: readonly LogLine[], query: string, errorsOnly: boolean): LogLine[] {
  const searchText: string = query.trim().toLowerCase();
  return lines.filter((line: LogLine): boolean =>
    (!errorsOnly || line.isError) && (searchText === "" || line.text.toLowerCase().includes(searchText)));
}

export function parseTarget(value: string | null): LogTarget | null {
  const match: RegExpExecArray | null = value === null ? null : /(issue|pr) ?#(\d+)\s*$/i.exec(value);
  if (match === null) {
    return null;
  }
  return { kind: match[1].toLowerCase() === "issue" ? "issue" : "pr", number: Number(match[2]) };
}

export function readRunId(text: string | null): number | null {
  if (text === null) {
    return null;
  }
  // 「바뀐 코드」 아래는 저장소의 글이라 다른 실행 주소가 섞일 수 있어 읽지 않는다
  const ownText: string = text.split("\n## 바뀐 코드\n")[0];
  const match: RegExpExecArray | null = /claude-run:(\d+)/.exec(ownText) ?? /\/actions\/runs\/(\d+)/.exec(ownText);
  return match === null ? null : Number(match[1]);
}

export function makeSizeText(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function makeSpentTimeText(started: string, finished: string): string {
  const seconds: number = Math.max(0, Math.round((Date.parse(finished) - Date.parse(started)) / 1000));
  const minutes: number = Math.floor(seconds / 60);
  return minutes === 0 ? `${seconds}초` : `${minutes}분 ${seconds % 60}초`;
}

export function countErrorLines(lines: readonly LogLine[]): number {
  return lines.filter((line: LogLine): boolean => line.isError).length;
}
