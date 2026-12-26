import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogLine } from "@/features/logs/types/log-line";
import type { LogTarget } from "@/features/logs/types/log-target";
import type { LogFile } from "@/types/log-file";

const HEADER_START: string = "# claude-log ";
const DID_START: string = " did=";
const ANSI_PATTERN: RegExp = /\x1b\[[0-9;?]*[A-Za-z]/g;
// "실패 0", "0개 실패", "실패가 없었어요", "## 실패 원인", "0 errors" 처럼 실패가 없다는 줄은 빼요.
// ponytail: 낱말로 고르는 어림 규칙이에요. 오탐이 남으면 엔진이 줄 앞에 표시를 붙이게 바꿔요
const ERROR_PATTERN: RegExp = /⚠|❌|(?<!\b0개?\s?)실패(?!\s*:?\s*0\b|\s*원인|[가는도]?\s*없)|(?<!\b0 )error|\bfatal\b/i;
// 마크다운 표의 머리말 아래 줄 "|---|---:|". 칸마다 줄표가 셋 이상이라, 빈 값을 줄표 하나로 적은 본문 줄("| - |")은 아니다
const TABLE_RULE_PATTERN: RegExp = /^\|(\s*:?-{3,}:?\s*\|)+\s*$/;

/** 주소의 "<실행 id>-<시도>" 를 읽은 값입니다. */
export interface RunKey {
  readonly runId: number;
  readonly attempt: number;
}

export function parseRunKey(value: string): RunKey | null {
  const match: RegExpExecArray | null = /^(\d+)-(\d+)$/.exec(value);
  return match === null ? null : { runId: Number(match[1]), attempt: Number(match[2]) };
}

/** 실행 id 마다 가장 나중 시도의 로그입니다. 로그 목록과 역할별 기록이 씁니다. */
export function latestLogByRun(files: readonly LogFile[]): Map<number, LogFile> {
  const map: Map<number, LogFile> = new Map();
  for (const file of files) {
    const old: LogFile | undefined = map.get(file.runId);
    if (old === undefined || old.attempt < file.attempt) {
      map.set(file.runId, file);
    }
  }
  return map;
}

/** 원문을 머리말과 나머지 줄로 나눈 값입니다. */
export interface ParsedLog {
  // 머리말이 없거나 깨졌으면 null
  readonly header: LogHeader | null;
  readonly lines: string[];
}

/** 머리말이 있으면 떼어 읽고, 나머지 줄을 돌려줍니다. 머리말이 없거나 깨졌으면 header 는 null 입니다. */
export function parseLog(text: string): ParsedLog {
  // git·npm 의 색 코드를 지우고, 진행 표시(\r 로 같은 줄을 덮어쓰기)는 터미널처럼 마지막 것만 남긴다
  const lines: string[] = text.replace(ANSI_PATTERN, "").replace(/\n$/, "").split("\n")
    .map((line: string): string => {
      const trimmed: string = line.replace(/\r+$/, "");
      return trimmed.slice(trimmed.lastIndexOf("\r") + 1);
    });
  if (!lines[0]?.startsWith(HEADER_START)) {
    return { header: null, lines: lines };
  }
  // 「한 일」 문장에는 빈칸이 있어 머리말 맨 끝에 와요. 그 앞까지만 칸으로 나눠요
  const didAt: number = lines[0].indexOf(DID_START);
  const fields: Record<string, string> = Object.fromEntries(
    lines[0].slice(HEADER_START.length, didAt === -1 ? undefined : didAt).split(" ")
      .map((part: string): string[] => [part.slice(0, part.indexOf("=")), part.slice(part.indexOf("=") + 1)])
      .filter(([key]: string[]): boolean => key !== ""),
  );
  const header: LogHeader = {
    role: fields.role ?? "",
    runId: Number(fields.run ?? 0),
    attempt: Number(fields.attempt ?? 1),
    target: fields.target === undefined || fields.target === "-" ? null : fields.target,
    issue: /^[1-9]\d{0,8}$/.test(fields.issue ?? "") ? Number(fields.issue) : null,
    status: fields.status ?? "",
    started: fields.started ?? "",
    finished: fields.finished ?? "",
    did: didAt === -1 ? null : lines[0].slice(didAt + DID_START.length).trim() || null,
  };
  return { header: header, lines: lines.slice(1) };
}

/** 원문의 첫 줄 머리말만 읽어요. 줄을 다 나누지 않아 5MB 로그에서도 싸요. 머리말이 없거나 깨졌으면 null 이에요. */
export function parseHeader(text: string): LogHeader | null {
  return parseLog(text.slice(0, text.indexOf("\n") + 1 || undefined)).header;
}

export function isErrorLine(line: string): boolean {
  // node --test 의 통과 줄(✔ … RangeError 를 던진다)은 오류가 아니에요
  return !line.startsWith("✔") && ERROR_PATTERN.test(line);
}

export function logLines(lines: readonly string[]): LogLine[] {
  // 표 머리말(「| 사례 | 실패한 채점 |」)은 칸 이름이라 오류로 세지 않아요
  return lines.map((text: string, index: number): LogLine =>
    ({ number: index + 1, text: text, isError: isErrorLine(text) && !(text.startsWith("|") && TABLE_RULE_PATTERN.test(lines[index + 1] ?? "")) }));
}

/** 찾는 말(대소문자 무시)과 「오류만 보기」로 줄을 거릅니다. 줄 번호는 그대로 둡니다. */
export function filterLines(lines: readonly LogLine[], query: string, errorsOnly: boolean): LogLine[] {
  const needle: string = query.trim().toLowerCase();
  return lines.filter((line: LogLine): boolean =>
    (!errorsOnly || line.isError) && (needle === "" || line.text.toLowerCase().includes(needle)));
}

/** 머리말의 "issue#5", 실행 제목 끝의 "issue #5"·"PR #10" 을 읽습니다. */
export function parseTarget(value: string | null): LogTarget | null {
  const match: RegExpExecArray | null = value === null ? null : /(issue|pr) ?#(\d+)\s*$/i.exec(value);
  if (match === null) {
    return null;
  }
  return { kind: match[1].toLowerCase() === "issue" ? "issue" : "pr", number: Number(match[2]) };
}

/**
 * 코멘트 본문의 `<!-- claude-run:ID -->` 나 실행 주소에서 실행 id 를 읽습니다.
 * 본문에 붙은 명령 출력에 다른 실행 주소가 섞일 수 있어 마커를 먼저 봅니다.
 */
export function runIdOf(text: string | null): number | null {
  if (text === null) {
    return null;
  }
  // 일꾼 보고 끝의 「바뀐 코드」 절은 저장소 글이라 읽지 않는다
  const own: string = text.split("\n## 바뀐 코드\n")[0];
  const match: RegExpExecArray | null = /claude-run:(\d+)/.exec(own) ?? /\/actions\/runs\/(\d+)/.exec(own);
  return match === null ? null : Number(match[1]);
}

export function sizeText(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** 시작과 끝 사이를 "1분 12초" 처럼 써요. */
export function spanText(started: string, finished: string): string {
  const seconds: number = Math.max(0, Math.round((Date.parse(finished) - Date.parse(started)) / 1000));
  const minutes: number = Math.floor(seconds / 60);
  return minutes === 0 ? `${seconds}초` : `${minutes}분 ${seconds % 60}초`;
}

/** 오류로 본 줄의 수예요. */
export function countErrorLines(lines: readonly LogLine[]): number {
  return lines.filter((line: LogLine): boolean => line.isError).length;
}
