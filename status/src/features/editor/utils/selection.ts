import type { Text } from "@codemirror/state";

import type { LineRange } from "@/features/dashboard/utils/code-request";

/**
 * 편집 칸에서 고른 글이 걸친 줄의 범위입니다. 고른 글이 없으면 커서가 있는 줄이에요.
 *
 * @param doc - 편집 칸의 글(CodeMirror 의 문서).
 * @param from - 고른 글의 첫 글자 위치.
 * @param to - 고른 글의 끝 위치.
 */
export function rangeOfSelection(doc: Text, from: number, to: number): LineRange {
  // 파일 끝의 줄바꿈 뒤에 보이는 빈 줄은 파일의 줄이 아니다
  const last: number = doc.lines > 1 && doc.line(doc.lines).length === 0 ? doc.lines - 1 : doc.lines;
  const first: number = Math.min(doc.lineAt(from).number, last);
  // 줄 머리에서 끝난 선택은 그 줄을 고른 것이 아니다(세 줄을 끌어 고르면 끝이 넷째 줄 머리에 온다)
  const endLine: number = doc.lineAt(to > from && doc.lineAt(to).from === to ? to - 1 : to).number;
  return { start: first, end: Math.max(first, Math.min(endLine, last)) };
}
