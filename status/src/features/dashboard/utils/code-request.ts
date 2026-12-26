import type { Comment } from "@/types/github/comment";
import { diffLineKind } from "@/utils/diff-lines";
import type { LineRange } from "@/utils/line-range";

// 엔진의 일꾼 지시문이 이 글자를 그대로 찾는다.
export const CODE_REQUEST_TITLE: string = "✏️ 코드 수정 요청";

// 엔진(dispatch/github.py)은 코멘트마다 앞의 2000자만 일꾼에게 넘긴다.
const COMMENT_MAX_LENGTH: number = 2000;
export const REQUEST_TEXT_MAX: number = 600;
const EXCERPT_MAX_LINES: number = 40;
const EXCERPT_MAX_LENGTH: number = 900;
const EXCERPT_LINE_MAX: number = 160;
// 엔진(dispatch/github.py)은 마지막 착수 뒤의 사람 코멘트를 20개까지만 일꾼에게 넘긴다.
export const PENDING_REQUESTS_MAX: number = 20;
export const GAP_LINE: string = "⋯";

export interface CodeRow {
  readonly text: string;
  readonly code: string;
  readonly line: number | null;
  readonly kind: "add" | "del" | "hunk" | "ctx";
}

export function rowsOfPatch(patch: string): CodeRow[] {
  let next: number = 0;
  return patch.split("\n").map((text: string): CodeRow => {
    const kind: CodeRow["kind"] = diffLineKind(text) ?? "ctx";
    if (kind === "hunk") {
      next = Number(/^@@ -\d+(?:,\d+)? \+(\d+)/.exec(text)?.[1] ?? 0);
    }
    const isLine: boolean = (kind === "add" || kind === "ctx") && !text.startsWith("\\");
    return { text: text, code: text.slice(1), line: isLine ? next++ : null, kind: kind };
  });
}

export function rangeAfterPick(current: LineRange | null, line: number, extend: boolean): LineRange {
  if (!extend || current === null) {
    return { start: line, end: line };
  }
  return { start: Math.min(current.start, line), end: Math.max(current.start, line) };
}

export function codeOfRange(rows: readonly CodeRow[], range: LineRange): string[] {
  const code: string[] = [];
  let previous: number | null = null;
  for (const row of rows) {
    if (row.line === null || row.line < range.start || row.line > range.end) {
      continue;
    }
    if (previous !== null && row.line !== previous + 1) {
      code.push(GAP_LINE);
    }
    code.push(row.code);
    previous = row.line;
  }
  return code;
}

export interface Excerpt {
  readonly lines: readonly string[];
  readonly omitted: number;
}

// 이모지는 글자 두 칸을 써서 가운데를 자르면 깨진다.
function clip(text: string, max: number): string {
  const cut: string = text.slice(0, max);
  return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
}

function clipLine(line: string): string {
  return line.length > EXCERPT_LINE_MAX ? `${clip(line, EXCERPT_LINE_MAX)}…` : line;
}

export function excerptOf(lines: readonly string[], maxLength: number = EXCERPT_MAX_LENGTH): Excerpt {
  const clipped: string[] = lines.map(clipLine);

  function lengthOf(kept: number): number {
    return [...clipped.slice(0, Math.ceil(kept / 2)), ...clipped.slice(clipped.length - Math.floor(kept / 2))].join("\n").length;
  }

  let keep: number = Math.min(clipped.length, EXCERPT_MAX_LINES);
  while (keep > 1 && lengthOf(keep) > maxLength) {
    keep--;
  }
  if (keep === clipped.length) {
    return { lines: clipped, omitted: 0 };
  }
  const omitted: number = clipped.length - keep;
  return {
    lines: [...clipped.slice(0, Math.ceil(keep / 2)), `⋯ (가운데 ${omitted}줄 줄임) ⋯`, ...clipped.slice(clipped.length - Math.floor(keep / 2))],
    omitted: omitted,
  };
}

// 코드 안의 백틱이 코드 블록을 먼저 닫지 못하게 더 길게 친다.
function fenceFor(body: string, shortest: number): string {
  const longest: number = Math.max(shortest - 1, ...(body.match(/`+/g) ?? []).map((run: string): number => run.length));
  return "`".repeat(longest + 1);
}

// 엔진이 코드나 요청 글 속의 <!-- claude-… --> 를 제 표식으로 읽지 못하게 한다.
function plain(text: string): string {
  return text.replaceAll("<!--", "<!\u200b--");
}

export interface CodeRequest {
  readonly path: string;
  readonly range: LineRange;
  readonly base: string;
  readonly lines: readonly string[];
  readonly text: string;
}

export function buildCodeRequest(request: CodeRequest): string {
  const path: string = plain(request.path.replace(/\s+/g, " "));
  const base: string = plain(request.base.replace(/\s+/g, " "));
  const range: string = request.range.start === request.range.end
    ? `${request.range.start}`
    : `${request.range.start}~${request.range.end}`;
  const head: string[] = [
    CODE_REQUEST_TITLE,
    "",
    `- 파일: ${fenceFor(path, 1)}${path}${fenceFor(path, 1)}`,
    `- 줄: ${range}`,
    `- 기준 커밋: ${fenceFor(base, 1)}${base}${fenceFor(base, 1)}`,
    "",
    "고른 코드:",
    "",
  ];
  const text: string = plain(clip(request.text.trim(), REQUEST_TEXT_MAX));
  const note: string = `_(고른 코드가 길어 앞뒤만 실었어요. 전체는 파일의 ${range}번째 줄이에요.)_`;
  const room: number = COMMENT_MAX_LENGTH - head.join("\n").length - note.length - text.length - 100;
  const excerpt: Excerpt = excerptOf(request.lines.map(plain), Math.min(EXCERPT_MAX_LENGTH, room));
  const code: string = excerpt.lines.join("\n");
  const fence: string = fenceFor(code, 4);
  return [
    ...head,
    fence,
    code,
    fence,
    ...(excerpt.omitted === 0 ? [] : [note]),
    "",
    "요청:",
    "",
    text,
  ].join("\n");
}

export interface SentCodeRequest {
  readonly path: string;
  readonly range: LineRange;
  readonly text: string;
  readonly createdAt: string;
  readonly url: string;
  readonly hasStartAfter: boolean;
}

interface ParsedCodeRequest {
  readonly path: string;
  readonly range: LineRange;
  readonly text: string;
}

export function parseCodeRequest(body: string): ParsedCodeRequest | null {
  const lines: string[] = body.replaceAll("\r\n", "\n").split("\n");
  if (lines[0] !== CODE_REQUEST_TITLE) {
    return null;
  }
  const path: string | undefined = /^- 파일: (`+)(.+)\1$/.exec(lines[2] ?? "")?.[2];
  const range: RegExpExecArray | null = /^- 줄: (\d+)(?:~(\d+))?$/.exec(lines[3] ?? "");
  const open: number = lines.findIndex((line: string): boolean => /^`{4,}$/.test(line));
  const close: number = open === -1 ? -1 : lines.indexOf(lines[open], open + 1);
  const textStart: number = close === -1 ? -1 : lines.indexOf("요청:", close + 1);
  if (path === undefined || range === null || textStart === -1) {
    return null;
  }
  const start: number = Number(range[1]);
  const end: number = Number(range[2] ?? range[1]);
  if (start < 1 || start > end) {
    return null;
  }
  return { path: path, range: { start: start, end: end }, text: lines.slice(textStart + 1).join("\n").trim() };
}

// 저장소를 고칠 수 없는 사람이 같은 모양으로 쓴 코멘트를 거른다. 엔진도 이런 코멘트는 읽지 않는다.
const TRUSTED_ASSOCIATIONS: readonly string[] = ["OWNER", "MEMBER", "COLLABORATOR"];

export function codeRequestsOf(comments: readonly Comment[]): SentCodeRequest[] {
  const requests: SentCodeRequest[] = [];
  comments.forEach((comment: Comment, index: number): void => {
    const parsed: ParsedCodeRequest | null = parseCodeRequest(comment.body);
    if (parsed !== null && TRUSTED_ASSOCIATIONS.includes(comment.author_association)) {
      requests.push({
        ...parsed,
        createdAt: comment.created_at,
        url: comment.html_url,
        hasStartAfter: comments.slice(index + 1).some((later: Comment): boolean => later.body.startsWith("🤖 착수했어요")),
      });
    }
  });
  return requests.reverse();
}
