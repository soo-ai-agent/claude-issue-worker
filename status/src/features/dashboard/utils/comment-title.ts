const RESULT_TITLE: RegExp = /^(🤖\s*)?Claude 실행 결과\s*(\[[^\]]*\]\s*)?\(노드:\s*([^)]+)\)\s*/;
const HEADING_MARK: RegExp = /^#+\s+/;
const TRAILING_COLON: RegExp = /\s*[:：]\s*$/;

const NODE_TEXT: Record<string, string> = {
  code: "작업 보고",
  fix: "고친 뒤 보고",
};

const MODE_TEXT: readonly (readonly [string, string])[] = [
  ["(observe)", "(관찰만)"],
  ["(on)", "(자동 병합)"],
  ["(off)", "(꺼짐)"],
];

function changeResultTitle(title: string): string {
  const match: RegExpExecArray | null = RESULT_TITLE.exec(title);
  if (match === null) {
    return title;
  }
  const [resultPart, robot = "", tag = "", nodePart]: string[] = match;
  const node: string = nodePart.trim();
  const nodeText: string = NODE_TEXT[node] ?? `작업 보고 (${node})`;
  const tagText: string = tag === "" ? "" : ` ${tag.trim()}`;
  return `${robot}일꾼 ${nodeText}${tagText}${title.slice(resultPart.length)}`;
}

export function makeCommentTitle(line: string): string {
  let title: string = changeResultTitle(line.trim().replace(HEADING_MARK, ""));
  for (const [mode, text] of MODE_TEXT) {
    title = title.replace(mode, text);
  }
  return title.replace(TRAILING_COLON, "");
}

export interface CommentParts {
  readonly headline: string;
  readonly rest: string;
}

export function splitCommentBody(body: string): CommentParts {
  const lines: string[] = body.trim().split("\n");
  return { headline: makeCommentTitle(lines[0]), rest: lines.slice(1).join("\n").trim() };
}
