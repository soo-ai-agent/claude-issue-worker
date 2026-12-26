// 일꾼 보고의 첫 줄: "🤖 Claude 실행 결과 [코드] (노드: code):"
const RESULT_TITLE: RegExp = /^(🤖\s*)?Claude 실행 결과\s*(\[[^\]]*\]\s*)?\(노드:\s*([^)]+)\)\s*/;
const HEADING_MARK: RegExp = /^#+\s+/;
const TRAILING_COLON: RegExp = /\s*[:：]\s*$/;

// 엔진의 노드 이름을 사람이 읽는 말로 바꾼다
const NODE_TEXT: Record<string, string> = {
  code: "작업 보고",
  fix: "고친 뒤 보고",
};

// 병합 관문의 방식(CLAUDE_AUTO_MERGE)을 사람이 읽는 말로 바꾼다
const MODE_TEXT: readonly (readonly [string, string])[] = [
  ["(observe)", "(관찰만)"],
  ["(on)", "(자동 병합)"],
  ["(off)", "(꺼짐)"],
];

/**
 * 엔진 코멘트의 첫 줄을 카드 제목으로 읽기 쉽게 고칩니다.
 *
 * @param line - 코멘트 첫 줄.
 * @returns 머리의 # 과 끝의 : 를 빼고, 노드나 관문 방식 같은 낱말을 쉬운 말로 바꾼 제목.
 */
export function commentTitle(line: string): string {
  let title: string = line.trim().replace(HEADING_MARK, "");
  const result: RegExpExecArray | null = RESULT_TITLE.exec(title);
  if (result !== null) {
    const node: string = result[3].trim();
    const tag: string = (result[2] ?? "").trim();
    const nodeText: string = NODE_TEXT[node] ?? `작업 보고 (${node})`;
    title = `${result[1] ?? ""}일꾼 ${nodeText}${tag === "" ? "" : ` ${tag}`}${title.slice(result[0].length)}`;
  }
  for (const [mode, text] of MODE_TEXT) {
    title = title.replace(mode, text);
  }
  return title.replace(TRAILING_COLON, "");
}

/** 코멘트의 제목 줄과 나머지 본문입니다. */
export interface CommentParts {
  readonly headline: string;
  readonly rest: string;
}

/** 코멘트 첫 줄을 제목으로, 나머지를 마크다운 본문으로 나눕니다. */
export function splitCommentBody(body: string): CommentParts {
  const lines: string[] = body.trim().split("\n");
  return { headline: commentTitle(lines[0] ?? ""), rest: lines.slice(1).join("\n").trim() };
}
