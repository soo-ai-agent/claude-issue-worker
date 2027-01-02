import { readPromptOptions } from "@/features/prompt/utils/prompt-options";
import type { Comment } from "@/types/github";
import { CommentStart, isPersonComment, isReply } from "@/utils/comment-kind";
import type { LineRange } from "@/utils/line-range";

// 엔진의 일꾼 지시문이 이 글자를 그대로 찾는다
export const CODE_REQUEST_TITLE: string = "✏️ 코드 수정 요청";
const TEXT_HEADING: string = "요청:";

// 엔진(dispatch/conversation.py)은 코멘트마다 앞의 2000자만 일꾼에게 넘긴다
const COMMENT_MAX_LENGTH: number = 2000;
const FENCE_AND_HEADING_MAX_LENGTH: number = 100;
export const REQUEST_TEXT_MAX: number = 600;
const SHORT_CODE_MAX_LINES: number = 40;
const SHORT_CODE_MAX_LENGTH: number = 900;
const CODE_LINE_MAX_LENGTH: number = 160;

interface CodeRequest {
  path: string;
  range: LineRange;
  baseCommit: string;
  codeLines: string[];
  text: string;
}

export function buildCodeRequest(request: CodeRequest): string {
  const { start, end }: LineRange = request.range;
  const rangeText: string = start === end ? `${start}` : `${start}~${end}`;
  const head: string = [CODE_REQUEST_TITLE, "", `- 파일: ${makeInlineCode(request.path)}`, `- 줄: ${rangeText}`, `- 기준 커밋: ${makeInlineCode(request.baseCommit)}`, "", "고른 코드:", ""].join("\n");
  const text: string = breakCommentMarks(cutText(request.text.trim(), REQUEST_TEXT_MAX));
  const cutNote: string = `_(고른 코드가 길어 앞뒤만 실었어요. 전체는 파일의 ${rangeText}번째 줄이에요.)_`;

  const lengthWithoutCode: number = head.length + cutNote.length + text.length + FENCE_AND_HEADING_MAX_LENGTH;
  const maxCodeLength: number = Math.min(SHORT_CODE_MAX_LENGTH, COMMENT_MAX_LENGTH - lengthWithoutCode);
  const shortCode: ShortCode = makeShortCode(request.codeLines.map(breakCommentMarks), maxCodeLength);
  const code: string = shortCode.lines.join("\n");
  const fence: string = makeFence(code, 4);

  const lines: string[] = [head, fence, code, fence];
  if (shortCode.removedLineCount > 0) {
    lines.push(cutNote);
  }
  lines.push("", TEXT_HEADING, "", text);
  return lines.join("\n");
}

export interface ShortCode {
  lines: string[];
  removedLineCount: number;
}

export function makeShortCode(lines: readonly string[], maxLength: number = SHORT_CODE_MAX_LENGTH): ShortCode {
  const cutLines: string[] = lines.map(cutLongLine);
  let keptCount: number = Math.min(cutLines.length, SHORT_CODE_MAX_LINES);
  while (keptCount > 1 && keepBothEnds(cutLines, keptCount, []).join("\n").length > maxLength) {
    keptCount -= 1;
  }
  const removedLineCount: number = cutLines.length - keptCount;
  if (removedLineCount === 0) {
    return { lines: cutLines, removedLineCount };
  }
  const gapLine: string = `⋯ (가운데 ${removedLineCount}줄 줄임) ⋯`;
  return { lines: keepBothEnds(cutLines, keptCount, [gapLine]), removedLineCount };
}

function keepBothEnds(lines: readonly string[], keptCount: number, gapLines: readonly string[]): string[] {
  const frontCount: number = Math.ceil(keptCount / 2);
  const backCount: number = keptCount - frontCount;
  const front: string[] = lines.slice(0, frontCount);
  const back: string[] = lines.slice(lines.length - backCount);
  return [...front, ...gapLines, ...back];
}

function cutLongLine(line: string): string {
  return line.length > CODE_LINE_MAX_LENGTH ? `${cutText(line, CODE_LINE_MAX_LENGTH)}…` : line;
}

// 이모지는 글자 두 칸을 써서 가운데를 자르면 깨진다
const HALF_EMOJI_AT_END: RegExp = /[\uD800-\uDBFF]$/;

function cutText(text: string, max: number): string {
  const shortText: string = text.slice(0, max);
  return HALF_EMOJI_AT_END.test(shortText) ? shortText.slice(0, -1) : shortText;
}

const BACKTICKS: RegExp = /`+/g;
const BLANKS: RegExp = /\s+/g;

// 마크다운의 코드 블록은 안의 백틱이 울타리만큼 길면 거기서 닫힌다
function makeFence(body: string, minLength: number): string {
  let length: number = minLength;
  for (const [backticks] of body.matchAll(BACKTICKS)) {
    length = Math.max(length, backticks.length + 1);
  }
  return "`".repeat(length);
}

// 보안: 엔진이 글 속의 <!-- claude-… --> 를 제 표식으로 읽지 못하게 한다
function breakCommentMarks(text: string): string {
  return text.replaceAll("<!--", "<!\u200b--");
}

function makeInlineCode(text: string): string {
  const oneLine: string = breakCommentMarks(text.replace(BLANKS, " "));
  const fence: string = makeFence(oneLine, 1);
  return `${fence}${oneLine}${fence}`;
}

export interface SentCodeRequest {
  path: string;
  range: LineRange;
  text: string;
  createdAt: string;
  url: string;
  hasStartAfter: boolean;
}

export function getSentCodeRequests(comments: readonly Comment[]): SentCodeRequest[] {
  const lastStartIndex: number = comments.findLastIndex((comment: Comment): boolean => !isPersonComment(comment) && comment.body.startsWith(CommentStart.DISPATCH));
  const requests: SentCodeRequest[] = [];
  for (const [index, comment] of comments.entries()) {
    const request: ParsedCodeRequest | null = parseCodeRequest(comment.body);
    if (request !== null && isReply(comment)) {
      requests.push({
        ...request,
        createdAt: comment.created_at,
        url: comment.html_url,
        hasStartAfter: index < lastStartIndex,
      });
    }
  }
  return requests.toReversed();
}

// 예: "- 파일: `src/cart.js`" 에서 "src/cart.js". 경로에 백틱이 있으면 더 긴 백틱으로 감싼다
const PATH_LINE: RegExp = /^- 파일: (`+)(.+)\1$/;
// 예: "- 줄: 7", "- 줄: 12~13"
const RANGE_LINE: RegExp = /^- 줄: (\d+)(?:~(\d+))?$/;
const FENCE_LINE: RegExp = /^`{4,}$/;

interface ParsedCodeRequest {
  path: string;
  range: LineRange;
  text: string;
}

export function parseCodeRequest(body: string): ParsedCodeRequest | null {
  const text: string = readPromptOptions(body.replaceAll("\r\n", "\n")).text;
  const lines: string[] = text.split("\n");
  const [title, , pathLine = "", rangeLine = ""]: string[] = lines;
  const pathMatch: RegExpExecArray | null = PATH_LINE.exec(pathLine);
  const rangeMatch: RegExpExecArray | null = RANGE_LINE.exec(rangeLine);
  const headingIndex: number = findHeadingAfterFence(lines);
  if (title !== CODE_REQUEST_TITLE || pathMatch === null || rangeMatch === null || headingIndex === -1) {
    return null;
  }
  const [, startText, endText = startText]: RegExpExecArray = rangeMatch;
  const start: number = Number(startText);
  const end: number = Number(endText);
  if (start < 1 || start > end) {
    return null;
  }
  const textLines: string[] = lines.slice(headingIndex + 1);
  return { path: pathMatch[2], range: { start, end }, text: textLines.join("\n").trim() };
}

function findHeadingAfterFence(lines: readonly string[]): number {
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
