import type { Comment } from "@/types/github";
import { diffLineKind } from "@/utils/diff-lines";

/** 코드 수정 요청 코멘트의 첫 줄입니다. 엔진(work/work)의 일꾼 지시문이 같은 글자를 찾아요. */
export const CODE_REQUEST_TITLE: string = "✏️ 코드 수정 요청";

// 엔진(dispatch/github.py 의 MAX_COMMENT_LENGTH)은 코멘트 하나를 2000자까지만 일꾼에게 넘긴다.
// 요청 글이 잘리지 않게, 고른 코드는 머리(파일 경로 포함)와 요청 글을 뺀 나머지 길이만 쓴다
const COMMENT_MAX_LENGTH: number = 2000;
export const REQUEST_TEXT_MAX: number = 600;
const EXCERPT_MAX_LINES: number = 40;
const EXCERPT_MAX_LENGTH: number = 900;
const EXCERPT_LINE_MAX: number = 160;
// 엔진(dispatch/github.py 의 MAX_NEW_HUMAN_COMMENTS_IN_PROMPT)은 마지막 착수 뒤의 사람 코멘트를 이만큼까지만 일꾼에게 넘긴다
export const PENDING_REQUESTS_MAX: number = 20;
// 고른 범위 가운데 화면에 없는 줄(diff 의 구간 사이)이 빠진 자리
export const GAP_LINE: string = "⋯";

/** 고른 줄의 범위입니다. 파일의 줄 번호이고 start 가 end 보다 크지 않아요. */
export interface LineRange {
  readonly start: number;
  readonly end: number;
}

/** 화면에 그리는 코드 한 줄입니다. */
export interface CodeRow {
  // 화면에 보이는 글. diff 는 줄 머리의 +, - 를 그대로 둔다
  readonly text: string;
  // 요청에 싣는 코드. diff 는 줄 머리 글자를 뗀다
  readonly code: string;
  // 파일에서 몇 번째 줄인지. 뺀 줄과 구간 머리처럼 지금 파일에 없는 줄은 null 이라 고를 수 없다
  readonly line: number | null;
  readonly kind: "add" | "del" | "hunk" | "ctx";
}

/** 파일 원문을 줄마다 나눕니다. 이 이슈에서 더한 줄은 add 로 표시해요. */
export function rowsOfText(text: string, addedLines: ReadonlySet<number>): CodeRow[] {
  return text.replace(/\n$/, "").split("\n").map((line: string, index: number): CodeRow => (
    { text: line, code: line, line: index + 1, kind: addedLines.has(index + 1) ? "add" : "ctx" }
  ));
}

/** GitHub 이 준 patch(바뀐 줄 묶음)를 줄마다 나누고, 바뀐 뒤 파일의 줄 번호를 붙입니다. */
export function rowsOfPatch(patch: string): CodeRow[] {
  let next: number = 0;
  return patch.split("\n").map((text: string): CodeRow => {
    const kind: CodeRow["kind"] = diffLineKind(text) ?? "ctx";
    if (kind === "hunk") {
      next = Number(/^@@ -\d+(?:,\d+)? \+(\d+)/.exec(text)?.[1] ?? 0);
    }
    // "\ No newline at end of file" 은 파일의 줄이 아니다
    const isLine: boolean = (kind === "add" || kind === "ctx") && !text.startsWith("\\");
    return { text: text, code: text.slice(1), line: isLine ? next++ : null, kind: kind };
  });
}

/** patch 에서 더한 줄의 번호(바뀐 뒤 파일 기준)만 모읍니다. */
export function addedLinesOfPatch(patch: string | undefined): Set<number> {
  const lines: Set<number> = new Set();
  for (const row of rowsOfPatch(patch ?? "")) {
    if (row.kind === "add" && row.line !== null) {
      lines.add(row.line);
    }
  }
  return lines;
}

/** 줄 번호를 눌렀을 때의 새 범위입니다. extend(Shift)면 먼저 고른 줄부터 이 줄까지예요. */
export function rangeAfterPick(current: LineRange | null, line: number, extend: boolean): LineRange {
  if (!extend || current === null) {
    return { start: line, end: line };
  }
  return { start: Math.min(current.start, line), end: Math.max(current.start, line) };
}

/** 주소에 싣는 꼴입니다. 한 줄이면 "12", 여러 줄이면 "12-15". */
export function rangeParam(range: LineRange): string {
  return range.start === range.end ? `${range.start}` : `${range.start}-${range.end}`;
}

/** 주소의 lines 값을 읽습니다. 숫자가 아니거나 거꾸로면 null 이에요. */
export function parseRangeParam(value: string | null): LineRange | null {
  const match: RegExpExecArray | null = /^(\d+)(?:-(\d+))?$/.exec(value ?? "");
  if (match === null) {
    return null;
  }
  const range: LineRange = { start: Number(match[1]), end: Number(match[2] ?? match[1]) };
  return range.start >= 1 && range.start <= range.end ? range : null;
}

/** 사람이 읽는 꼴입니다. "12번째 줄", "12~15번째 줄". */
export function rangeLabel(range: LineRange): string {
  return range.start === range.end ? `${range.start}번째 줄` : `${range.start}~${range.end}번째 줄`;
}

/** 범위 안에서 지금 파일에 있는 줄의 코드만 고릅니다. 줄 번호가 건너뛰는 자리(diff 의 구간 사이)에는 「⋯」 줄을 넣어요. */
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
  // 가운데에서 뺀 줄 수. 0 이면 다 실었다
  readonly omitted: number;
}

// 이모지처럼 두 칸을 쓰는 글자의 가운데에서 끊지 않는다
function clip(text: string, max: number): string {
  const cut: string = text.slice(0, max);
  return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
}

const clipLine = (line: string): string => line.length > EXCERPT_LINE_MAX ? `${clip(line, EXCERPT_LINE_MAX)}…` : line;

/** 고른 코드가 길면 앞과 뒤만 남깁니다. 줄 수와 글자 수(maxLength) 둘 다 넘지 않게 줄여요. 적어도 한 줄은 남겨요. */
export function excerptOf(lines: readonly string[], maxLength: number = EXCERPT_MAX_LENGTH): Excerpt {
  const clipped: string[] = lines.map(clipLine);
  const length = (keep: number): number =>
    [...clipped.slice(0, Math.ceil(keep / 2)), ...clipped.slice(clipped.length - Math.floor(keep / 2))].join("\n").length;
  let keep: number = Math.min(clipped.length, EXCERPT_MAX_LINES);
  while (keep > 1 && length(keep) > maxLength) {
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

// 엔진의 shared/diff-report.js fenceFor 와 같은 방식: 본문의 가장 긴 백틱 줄보다 길게 쳐서 코드가 울타리를 닫지 못하게 한다
function fenceFor(body: string, shortest: number): string {
  const longest: number = Math.max(shortest - 1, ...(body.match(/`+/g) ?? []).map((run: string) => run.length));
  return "`".repeat(longest + 1);
}

// 엔진과 대시보드는 코멘트 속 <!-- claude-… --> 표식을 읽는다. 코드나 요청 글에 든 것이 표식으로 읽히지 않게 사이에 폭 없는 글자를 끼운다
const plain = (text: string): string => text.replaceAll("<!--", "<!\u200b--");

export interface CodeRequest {
  readonly path: string;
  readonly range: LineRange;
  // 줄 번호를 센 기준. 커밋의 짧은 번호이거나 "기본 브랜치"
  readonly base: string;
  // 고른 코드. 줄마다 하나
  readonly lines: readonly string[];
  // 사람이 적은 요청
  readonly text: string;
}

/**
 * 이슈에 남길 코드 수정 요청 코멘트를 만듭니다. 사람이 읽기 쉽고 일꾼이 파일과 줄을 찾을 수 있는 꼴이에요.
 *
 * 고른 코드와 요청 글이 울타리나 표식을 흉내 내도 형식이 깨지지 않습니다. 전체는 엔진이 넘기는 2000자 안에 들어요.
 */
export function buildCodeRequest(request: CodeRequest): string {
  // 경로의 줄바꿈은 머리 줄을 끊으므로 빈칸으로 바꾼다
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
  // 울타리 두 줄, 가운데 줄임 줄, 「요청:」 둘레의 줄바꿈의 몫으로 100자를 남긴다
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

/** 보낸 코드 수정 요청 하나입니다. 코멘트에서 읽은 글이라 화면에는 글로만 그려요. */
export interface SentCodeRequest {
  readonly path: string;
  readonly range: LineRange;
  readonly text: string;
  readonly createdAt: string;
  readonly url: string;
  // 이 요청 뒤에 「🤖 착수했어요」 코멘트가 있는지. 엔진이 그 실행에서 이 요청을 읽었다는 보장은 아니다
  readonly hasStartAfter: boolean;
}

interface ParsedCodeRequest {
  readonly path: string;
  readonly range: LineRange;
  readonly text: string;
}

/** 코멘트 본문이 코드 수정 요청 꼴이면 파일, 줄, 요청 글을 읽습니다. 아니면 null 이에요. */
export function parseCodeRequest(body: string): ParsedCodeRequest | null {
  const lines: string[] = body.replaceAll("\r\n", "\n").split("\n");
  if (lines[0] !== CODE_REQUEST_TITLE) {
    return null;
  }
  const path: string | undefined = /^- 파일: (`+)(.+)\1$/.exec(lines[2] ?? "")?.[2];
  const range: RegExpExecArray | null = /^- 줄: (\d+)(?:~(\d+))?$/.exec(lines[3] ?? "");
  // 울타리는 여는 줄과 글자 수가 같은 줄에서만 닫힌다. 그 뒤의 "요청:" 줄부터가 요청 글이다
  const open: number = lines.findIndex((line: string) => /^`{4,}$/.test(line));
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

// 엔진은 저장소를 고칠 권한이 있는 사람의 코멘트만 읽는다. GitHub 이 코멘트마다 알려 주는 관계 가운데 그럴 수 있는 것들이다.
// 권한 자체는 아니라서(읽기만 하는 협력자도 있다) 어림이지만, 지나가던 사람이 같은 꼴로 쓴 코멘트는 걸러진다
const TRUSTED_ASSOCIATIONS: readonly string[] = ["OWNER", "MEMBER", "COLLABORATOR"];

/** 이슈 코멘트 가운데 저장소 사람이 남긴 코드 수정 요청만 골라 최근 것부터 돌려줍니다. */
export function codeRequestsOf(comments: readonly Comment[]): SentCodeRequest[] {
  const requests: SentCodeRequest[] = [];
  comments.forEach((comment: Comment, index: number) => {
    const parsed: ParsedCodeRequest | null = parseCodeRequest(comment.body);
    if (parsed !== null && TRUSTED_ASSOCIATIONS.includes(comment.author_association)) {
      requests.push({
        ...parsed,
        createdAt: comment.created_at,
        url: comment.html_url,
        hasStartAfter: comments.slice(index + 1).some((later: Comment) => later.body.startsWith("🤖 착수했어요")),
      });
    }
  });
  return requests.reverse();
}

/** 파일 나무에서 바뀐 파일과 그 파일이 든 폴더만 남깁니다. */
export function onlyChangedEntries<T extends { readonly path: string }>(entries: readonly T[], changedPaths: ReadonlySet<string>): T[] {
  const changed: string[] = [...changedPaths];
  return entries.filter((entry: T) =>
    changedPaths.has(entry.path) || changed.some((path: string) => path.startsWith(`${entry.path}/`)));
}
