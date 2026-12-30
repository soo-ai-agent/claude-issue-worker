// 코드 수정 요청을 이슈 코멘트로 쓰고, 코멘트에서 다시 읽는다
import { readPromptOptions } from "@/features/prompt/utils/prompt-options";
import type { Comment } from "@/types/github";
import type { LineRange } from "@/utils/line-range";

// 엔진의 일꾼 지시문이 이 글자를 그대로 찾는다.
export const CODE_REQUEST_TITLE = "✏️ 코드 수정 요청";
const TEXT_HEADING = "요청:";

// 엔진(dispatch/conversation.py)은 코멘트마다 앞의 2000자만 일꾼에게 넘긴다.
const COMMENT_MAX_LENGTH = 2000;
const FENCE_AND_HEADING_MAX_LENGTH = 100;
export const REQUEST_TEXT_MAX = 600;
const SHORT_CODE_MAX_LINES = 40;
const SHORT_CODE_MAX_LENGTH = 900;
const CODE_LINE_MAX_LENGTH = 160;

interface CodeRequest {
  path: string;
  range: LineRange;
  baseCommit: string;
  codeLines: string[];
  text: string;
}

export function buildCodeRequest(request: CodeRequest): string {
  const { start, end } = request.range;
  const rangeText = start === end ? `${start}` : `${start}~${end}`;
  const head = [
    CODE_REQUEST_TITLE,
    "",
    `- 파일: ${makeInlineCode(request.path)}`,
    `- 줄: ${rangeText}`,
    `- 기준 커밋: ${makeInlineCode(request.baseCommit)}`,
    "",
    "고른 코드:",
    "",
  ].join("\n");
  const text = breakCommentMarks(cutText(request.text.trim(), REQUEST_TEXT_MAX));
  const cutNote = `_(고른 코드가 길어 앞뒤만 실었어요. 전체는 파일의 ${rangeText}번째 줄이에요.)_`;

  // 요청 글이 잘리지 않게, 다른 글을 먼저 넣고 남은 자리만큼만 코드를 싣는다
  const usedLength = head.length + cutNote.length + text.length + FENCE_AND_HEADING_MAX_LENGTH;
  const maxCodeLength = Math.min(SHORT_CODE_MAX_LENGTH, COMMENT_MAX_LENGTH - usedLength);
  const shortCode = makeShortCode(request.codeLines.map(breakCommentMarks), maxCodeLength);
  const code = shortCode.lines.join("\n");
  const fence = makeFence(code, 4);

  const lines = [head, fence, code, fence];
  if (shortCode.removedLineCount > 0) {
    lines.push(cutNote);
  }
  lines.push("", TEXT_HEADING, "", text);
  return lines.join("\n");
}

interface ShortCode {
  lines: string[];
  removedLineCount: number;
}

// 긴 코드는 앞뒤만 남기고 가운데를 줄인다
export function makeShortCode(
  lines: string[],
  maxLength: number = SHORT_CODE_MAX_LENGTH,
): ShortCode {
  const cutLines = lines.map(cutLongLine);
  let keptCount = Math.min(cutLines.length, SHORT_CODE_MAX_LINES);
  while (keptCount > 1 && keepBothEnds(cutLines, keptCount, []).join("\n").length > maxLength) {
    keptCount -= 1;
  }
  const removedLineCount = cutLines.length - keptCount;
  if (removedLineCount === 0) {
    return { lines: cutLines, removedLineCount };
  }
  const gapLine = `⋯ (가운데 ${removedLineCount}줄 줄임) ⋯`;
  return { lines: keepBothEnds(cutLines, keptCount, [gapLine]), removedLineCount };
}

function keepBothEnds(lines: string[], keptCount: number, gapLines: string[]): string[] {
  const frontCount = Math.ceil(keptCount / 2);
  const backCount = keptCount - frontCount;
  const front = lines.slice(0, frontCount);
  const back = lines.slice(lines.length - backCount);
  return [...front, ...gapLines, ...back];
}

function cutLongLine(line: string): string {
  return line.length > CODE_LINE_MAX_LENGTH ? `${cutText(line, CODE_LINE_MAX_LENGTH)}…` : line;
}

// 이모지는 글자 두 칸을 써서 가운데를 자르면 깨진다.
const HALF_EMOJI_AT_END = /[\uD800-\uDBFF]$/;

function cutText(text: string, max: number): string {
  const cut = text.slice(0, max);
  return HALF_EMOJI_AT_END.test(cut) ? cut.slice(0, -1) : cut;
}

// 코드 안의 백틱이 코드 블록을 먼저 닫지 못하게 더 길게 친다.
function makeFence(body: string, minLength: number): string {
  let length = minLength;
  for (const [backticks] of body.matchAll(/`+/g)) {
    length = Math.max(length, backticks.length + 1);
  }
  return "`".repeat(length);
}

// 엔진이 코드나 요청 글 속의 <!-- claude-… --> 를 제 표식으로 읽지 못하게 한다.
function breakCommentMarks(text: string): string {
  return text.replaceAll("<!--", "<!\u200b--");
}

function makeInlineCode(text: string): string {
  const oneLine = breakCommentMarks(text.replace(/\s+/g, " "));
  const fence = makeFence(oneLine, 1);
  return `${fence}${oneLine}${fence}`;
}

interface SentCodeRequest {
  path: string;
  range: LineRange;
  text: string;
  createdAt: string;
  url: string;
  hasStartAfter: boolean;
}

// 저장소를 고칠 수 없는 사람이 같은 모양으로 쓴 코멘트를 거른다. 엔진도 이런 코멘트는 읽지 않는다.
const TRUSTED_ASSOCIATIONS = ["OWNER", "MEMBER", "COLLABORATOR"];
const START_COMMENT_START = "🤖 착수했어요";

// 코멘트에서 보낸 요청만 골라 최근 것부터 돌려준다
export function getSentCodeRequests(comments: Comment[]): SentCodeRequest[] {
  const lastStartIndex = comments.findLastIndex((comment) =>
    comment.body.startsWith(START_COMMENT_START),
  );
  const requests: SentCodeRequest[] = [];
  comments.forEach((comment, index) => {
    const request = parseCodeRequest(comment.body);
    if (request !== null && TRUSTED_ASSOCIATIONS.includes(comment.author_association)) {
      requests.push({
        ...request,
        createdAt: comment.created_at,
        url: comment.html_url,
        hasStartAfter: index < lastStartIndex,
      });
    }
  });
  return requests.reverse();
}

// 예: "- 파일: `src/cart.js`" 에서 "src/cart.js". 경로에 백틱이 있으면 더 긴 백틱으로 감싼다
const PATH_LINE = /^- 파일: (`+)(.+)\1$/;
// 예: "- 줄: 7", "- 줄: 12~13"
const RANGE_LINE = /^- 줄: (\d+)(?:~(\d+))?$/;
const FENCE_LINE = /^`{4,}$/;

interface ParsedCodeRequest {
  path: string;
  range: LineRange;
  text: string;
}

// buildCodeRequest 가 쓴 모양이 아니면 null
export function parseCodeRequest(body: string): ParsedCodeRequest | null {
  const { text } = readPromptOptions(body.replaceAll("\r\n", "\n"));
  const lines = text.split("\n");
  if (lines[0] !== CODE_REQUEST_TITLE) {
    return null;
  }
  const path = PATH_LINE.exec(lines[2] ?? "")?.[2];
  const range = RANGE_LINE.exec(lines[3] ?? "");
  const headingIndex = findTextHeading(lines);
  if (path === undefined || range === null || headingIndex === -1) {
    return null;
  }
  const start = Number(range[1]);
  const end = Number(range[2] ?? range[1]);
  if (start < 1 || start > end) {
    return null;
  }
  const textLines = lines.slice(headingIndex + 1);
  return { path, range: { start, end }, text: textLines.join("\n").trim() };
}

// 고른 코드 안에도 "요청:" 이라는 줄이 있을 수 있어, 코드 블록이 닫힌 뒤부터 찾는다
function findTextHeading(lines: string[]): number {
  const fenceStart = lines.findIndex((line) => FENCE_LINE.test(line));
  if (fenceStart === -1) {
    return -1;
  }
  const fenceEnd = lines.indexOf(lines[fenceStart], fenceStart + 1);
  if (fenceEnd === -1) {
    return -1;
  }
  return lines.indexOf(TEXT_HEADING, fenceEnd + 1);
}
