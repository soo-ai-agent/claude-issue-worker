import { RoleKey } from "@/config/engine";
import type { LogFile, LogHeader, LogLine, LogTarget } from "@/features/logs/types/logs";

const PATH_PATTERN: RegExp = /^logs\/([a-z]+)\/(\d+)-(\d+)\.(log|jsonl)$/;
const HEADER_START: string = "# claude-log ";
const DID_START: string = " did=";
const ANSI_PATTERN: RegExp = /\x1b\[[0-9;?]*[A-Za-z]/g;
// "실패 0", "0개 실패", "실패가 없었어요", "## 실패 원인", "0 errors" 처럼 실패가 없다는 줄은 빼요.
// ponytail: 낱말로 고르는 어림 규칙이에요. 오탐이 남으면 엔진이 줄 앞에 표시를 붙이게 바꿔요
const ERROR_PATTERN: RegExp = /⚠|❌|(?<!\b0개?\s?)실패(?!\s*:?\s*0\b|\s*원인|[가는도]?\s*없)|(?<!\b0 )error|\bfatal\b/i;
// 마크다운 표의 머리말 아래 줄 "|---|---:|". 칸마다 줄표가 셋 이상이라, 빈 값을 줄표 하나로 적은 본문 줄("| - |")은 아니다
const TABLE_RULE_PATTERN: RegExp = /^\|(\s*:?-{3,}:?\s*\|)+\s*$/;

export function isRoleKey(value: string): value is RoleKey {
  return (Object.values(RoleKey) as string[]).includes(value);
}

/** 실행 주소 조각 "<runId>-<attempt>" 입니다. */
export function runKeyOf(file: Pick<LogFile, "runId" | "attempt">): string {
  return `${file.runId}-${file.attempt}`;
}

export function parseRunKey(value: string): { runId: number; attempt: number } | null {
  const match: RegExpExecArray | null = /^(\d+)-(\d+)$/.exec(value);
  return match === null ? null : { runId: Number(match[1]), attempt: Number(match[2]) };
}

/**
 * git 트리 항목을 실행 목록으로 바꿉니다. .log 가 없는 실행은 뺍니다.
 *
 * @param entries - GET /git/trees/claude-logs?recursive=1 의 tree.
 * @returns 실행 번호가 큰 것(최근)부터.
 */
export function logFilesOfTree(entries: readonly { path: string; type: string; size?: number }[]): LogFile[] {
  const byKey: Map<string, { role: RoleKey; runId: number; attempt: number; size: number | null; hasJsonl: boolean }> = new Map();
  for (const entry of entries) {
    const match: RegExpExecArray | null = entry.type === "blob" ? PATH_PATTERN.exec(entry.path) : null;
    if (match === null || !isRoleKey(match[1])) {
      continue;
    }
    const key: string = `${match[1]}/${match[2]}-${match[3]}`;
    const file = byKey.get(key) ?? { role: match[1], runId: Number(match[2]), attempt: Number(match[3]), size: null, hasJsonl: false };
    if (match[4] === "log") {
      file.size = entry.size ?? 0;
    } else {
      file.hasJsonl = true;
    }
    byKey.set(key, file);
  }
  return [...byKey.values()]
    .filter((file) => file.size !== null)
    .map((file): LogFile => ({ role: file.role, runId: file.runId, attempt: file.attempt, hasJsonl: file.hasJsonl, size: file.size ?? 0 }))
    .sort((left: LogFile, right: LogFile) => right.runId - left.runId || right.attempt - left.attempt);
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

/** 머리말이 있으면 떼어 읽고, 나머지 줄을 돌려줍니다. 머리말이 없거나 깨졌으면 header 는 null 입니다. */
export function parseLog(text: string): { header: LogHeader | null; lines: string[] } {
  // git·npm 의 색 코드를 지우고, 진행 표시(\r 로 같은 줄을 덮어쓰기)는 터미널처럼 마지막 것만 남긴다
  const lines: string[] = text.replace(ANSI_PATTERN, "").replace(/\n$/, "").split("\n")
    .map((line: string) => {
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
      .map((part: string) => [part.slice(0, part.indexOf("=")), part.slice(part.indexOf("=") + 1)])
      .filter(([key]: string[]) => key !== ""),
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
  return lines.filter((line: LogLine) =>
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
