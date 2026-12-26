import type { Comment } from "@/types/github/comment";
import { getDiffLineKind } from "@/utils/diff-lines";
import type { LineRange } from "@/utils/line-range";

// 엔진의 일꾼 지시문이 이 글자를 그대로 찾는다.
export const CODE_REQUEST_TITLE: string = "✏️ 코드 수정 요청";

// 엔진(dispatch/github.py)은 코멘트마다 앞의 2000자만 일꾼에게 넘긴다.
const COMMENT_MAX_LENGTH: number = 2000;
const FENCE_AND_HEADING_MAX_LENGTH: number = 100;
export const REQUEST_TEXT_MAX: number = 600;
const SHORT_CODE_MAX_LINES: number = 40;
const SHORT_CODE_MAX_LENGTH: number = 900;
const CODE_LINE_MAX_LENGTH: number = 160;
// 엔진(dispatch/github.py)은 마지막 착수 뒤의 사람 코멘트를 20개까지만 일꾼에게 넘긴다.
export const PENDING_REQUESTS_MAX: number = 20;
export const GAP_LINE: string = "⋯";
const TEXT_HEADING: string = "요청:";
const START_COMMENT_START: string = "🤖 착수했어요";

const HUNK_START_LINE: RegExp = /^@@ -\d+(?:,\d+)? \+(\d+)/;
const HALF_EMOJI_AT_END: RegExp = /[\uD800-\uDBFF]$/;
const BACKTICKS: RegExp = /`+/g;
const BLANKS: RegExp = /\s+/g;
const PATH_LINE: RegExp = /^- 파일: (`+)(.+)\1$/;
const RANGE_LINE: RegExp = /^- 줄: (\d+)(?:~(\d+))?$/;
const FENCE_LINE: RegExp = /^`{4,}$/;

export interface CodeRow {
  readonly shownText: string;
  readonly code: string;
  readonly lineNumber: number | null;
  readonly kind: "add" | "del" | "hunk" | "ctx";
}

export function readPatchRows(patch: string): CodeRow[] {
  const rows: CodeRow[] = [];
  let nextLineNumber: number = 0;
  for (const text of patch.split("\n")) {
    const kind: CodeRow["kind"] = getDiffLineKind(text) ?? "ctx";
    if (kind === "hunk") {
      nextLineNumber = Number(HUNK_START_LINE.exec(text)?.[1] ?? 0);
    }
    const isInFile: boolean = (kind === "add" || kind === "ctx") && !text.startsWith("\\");
    rows.push({ shownText: text, code: text.slice(1), lineNumber: isInFile ? nextLineNumber : null, kind: kind });
    if (isInFile) {
      nextLineNumber += 1;
    }
  }
  return rows;
}

export function getPickedRange(current: LineRange | null, line: number, isShiftPressed: boolean): LineRange {
  if (!isShiftPressed || current === null) {
    return { start: line, end: line };
  }
  return { start: Math.min(current.start, line), end: Math.max(current.start, line) };
}

export function getCodeInRange(rows: readonly CodeRow[], range: LineRange): string[] {
  const code: string[] = [];
  let previousLineNumber: number | null = null;
  for (const row of rows) {
    if (row.lineNumber === null || row.lineNumber < range.start || row.lineNumber > range.end) {
      continue;
    }
    if (previousLineNumber !== null && row.lineNumber !== previousLineNumber + 1) {
      code.push(GAP_LINE);
    }
    code.push(row.code);
    previousLineNumber = row.lineNumber;
  }
  return code;
}

export interface ShortCode {
  readonly lines: readonly string[];
  readonly removedLineCount: number;
}

// 이모지는 글자 두 칸을 써서 가운데를 자르면 깨진다.
function cutText(text: string, max: number): string {
  const cut: string = text.slice(0, max);
  return HALF_EMOJI_AT_END.test(cut) ? cut.slice(0, -1) : cut;
}

function cutLongLine(line: string): string {
  return line.length > CODE_LINE_MAX_LENGTH ? `${cutText(line, CODE_LINE_MAX_LENGTH)}…` : line;
}

function keepBothEnds(lines: readonly string[], keptCount: number, gapLines: readonly string[]): string[] {
  const front: string[] = lines.slice(0, Math.ceil(keptCount / 2));
  const back: string[] = lines.slice(lines.length - Math.floor(keptCount / 2));
  return [...front, ...gapLines, ...back];
}

export function makeShortCode(lines: readonly string[], maxLength: number = SHORT_CODE_MAX_LENGTH): ShortCode {
  const cutLines: string[] = lines.map(cutLongLine);
  let keptCount: number = Math.min(cutLines.length, SHORT_CODE_MAX_LINES);
  while (keptCount > 1 && keepBothEnds(cutLines, keptCount, []).join("\n").length > maxLength) {
    keptCount -= 1;
  }
  const removedLineCount: number = cutLines.length - keptCount;
  if (removedLineCount === 0) {
    return { lines: cutLines, removedLineCount: 0 };
  }
  return {
    lines: keepBothEnds(cutLines, keptCount, [`⋯ (가운데 ${removedLineCount}줄 줄임) ⋯`]),
    removedLineCount: removedLineCount,
  };
}

// 코드 안의 백틱이 코드 블록을 먼저 닫지 못하게 더 길게 친다.
function makeFence(body: string, minLength: number): string {
  const longest: number = Math.max(minLength - 1, ...(body.match(BACKTICKS) ?? []).map((backticks: string): number => backticks.length));
  return "`".repeat(longest + 1);
}

// 엔진이 코드나 요청 글 속의 <!-- claude-… --> 를 제 표식으로 읽지 못하게 한다.
function breakCommentMarks(text: string): string {
  return text.replaceAll("<!--", "<!\u200b--");
}

function makeInlineCode(text: string): string {
  const oneLine: string = breakCommentMarks(text.replace(BLANKS, " "));
  const fence: string = makeFence(oneLine, 1);
  return `${fence}${oneLine}${fence}`;
}

export interface CodeRequest {
  readonly path: string;
  readonly range: LineRange;
  readonly baseCommit: string;
  readonly codeLines: readonly string[];
  readonly text: string;
}

export function buildCodeRequest(request: CodeRequest): string {
  const range: string = request.range.start === request.range.end
    ? `${request.range.start}`
    : `${request.range.start}~${request.range.end}`;
  const head: string[] = [
    CODE_REQUEST_TITLE,
    "",
    `- 파일: ${makeInlineCode(request.path)}`,
    `- 줄: ${range}`,
    `- 기준 커밋: ${makeInlineCode(request.baseCommit)}`,
    "",
    "고른 코드:",
    "",
  ];
  const text: string = breakCommentMarks(cutText(request.text.trim(), REQUEST_TEXT_MAX));
  const note: string = `_(고른 코드가 길어 앞뒤만 실었어요. 전체는 파일의 ${range}번째 줄이에요.)_`;
  const maxCodeLength: number = COMMENT_MAX_LENGTH - head.join("\n").length - note.length - text.length - FENCE_AND_HEADING_MAX_LENGTH;
  const shortCode: ShortCode = makeShortCode(request.codeLines.map(breakCommentMarks), Math.min(SHORT_CODE_MAX_LENGTH, maxCodeLength));
  const code: string = shortCode.lines.join("\n");
  const fence: string = makeFence(code, 4);
  return [
    ...head,
    fence,
    code,
    fence,
    ...(shortCode.removedLineCount === 0 ? [] : [note]),
    "",
    TEXT_HEADING,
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

function findTextStart(lines: readonly string[]): number {
  const fenceStart: number = lines.findIndex((line: string): boolean => FENCE_LINE.test(line));
  if (fenceStart === -1) {
    return -1;
  }
  const fenceEnd: number = lines.indexOf(lines[fenceStart], fenceStart + 1);
  if (fenceEnd === -1) {
    return -1;
  }
  return lines.indexOf(TEXT_HEADING, fenceEnd + 1);
}

export function parseCodeRequest(body: string): ParsedCodeRequest | null {
  const lines: string[] = body.replaceAll("\r\n", "\n").split("\n");
  if (lines[0] !== CODE_REQUEST_TITLE) {
    return null;
  }
  const path: string | undefined = PATH_LINE.exec(lines[2] ?? "")?.[2];
  const range: RegExpExecArray | null = RANGE_LINE.exec(lines[3] ?? "");
  const textStart: number = findTextStart(lines);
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

export function getSentCodeRequests(comments: readonly Comment[]): SentCodeRequest[] {
  const requests: SentCodeRequest[] = [];
  comments.forEach((comment: Comment, index: number): void => {
    const parsed: ParsedCodeRequest | null = parseCodeRequest(comment.body);
    if (parsed !== null && TRUSTED_ASSOCIATIONS.includes(comment.author_association)) {
      requests.push({
        ...parsed,
        createdAt: comment.created_at,
        url: comment.html_url,
        hasStartAfter: comments.slice(index + 1).some((later: Comment): boolean => later.body.startsWith(START_COMMENT_START)),
      });
    }
  });
  return requests.reverse();
}
