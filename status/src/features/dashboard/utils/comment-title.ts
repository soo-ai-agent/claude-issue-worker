// 예: "🤖 Claude 실행 결과 [A1] (노드: code)". 앞의 🤖 와 [A1] 은 없을 수 있다
const RESULT_TITLE: RegExp = /^(🤖\s*)?Claude 실행 결과\s*(\[[^\]]*\]\s*)?\(노드:\s*([^)]+)\)\s*/;
export const HEADING_MARK: RegExp = /^#+\s+/;
const COLON_AT_END: RegExp = /\s*[:：]\s*$/;
const WARNING_MARK: RegExp = /^(?:⚠️|\s)+/u;

const NODE_TEXT: Partial<Record<string, string>> = {
  code: "작업 보고",
  fix: "고친 뒤 보고",
};

const MODE_TEXT: Record<string, string> = {
  "(observe)": "(관찰만)",
  "(on)": "(자동 병합)",
  "(off)": "(꺼짐)",
};

export function getFirstLine(text: string): string {
  return text.split("\n")[0];
}

export function getStopTitle(stopBody: string): string {
  return getFirstLine(stopBody).replace(WARNING_MARK, "");
}

export interface CommentParts {
  headline: string;
  rest: string;
}

export function splitCommentBody(body: string): CommentParts {
  const [firstLine, ...otherLines]: string[] = body.trim().split("\n");
  return { headline: makeCommentTitle(firstLine), rest: otherLines.join("\n").trim() };
}

export function makeCommentTitle(line: string): string {
  let title: string = changeResultTitle(line.trim().replace(HEADING_MARK, ""));
  for (const [mode, text] of Object.entries(MODE_TEXT)) {
    title = title.replace(mode, text);
  }
  return title.replace(COLON_AT_END, "");
}

function changeResultTitle(title: string): string {
  const match: RegExpExecArray | null = RESULT_TITLE.exec(title);
  if (match === null) {
    return title;
  }
  const [matchedText, robot = "", tag = "", nodePart]: RegExpExecArray = match;
  const node: string = nodePart.trim();
  const nodeText: string = NODE_TEXT[node] ?? `작업 보고 (${node})`;
  const tagText: string = tag === "" ? "" : ` ${tag.trim()}`;
  const restText: string = title.slice(matchedText.length);
  return `${robot}일꾼 ${nodeText}${tagText}${restText}`;
}
