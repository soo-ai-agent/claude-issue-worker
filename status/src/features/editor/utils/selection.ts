import type { EditorState, Text } from "@codemirror/state";

import type { LineRange } from "@/utils/line-range";

interface Cursor {
  line: number;
  column: number;
}

export function getCursor(state: EditorState): Cursor {
  const position = state.selection.main.head;
  const line = state.doc.lineAt(position);
  return { line: line.number, column: position - line.from + 1 };
}

export function isSameCursor(left: Cursor, right: Cursor): boolean {
  return left.line === right.line && left.column === right.column;
}

// 고른 글이 걸친 줄. from 과 to 는 글의 처음부터 센 글자 수다
export function getSelectedRange(doc: Text, from: number, to: number): LineRange {
  // 파일 끝의 줄바꿈 뒤에 있는 빈 줄은 마지막 줄로 친다
  const hasEmptyLastLine = doc.lines > 1 && doc.line(doc.lines).length === 0;
  const lastLine = hasEmptyLastLine ? doc.lines - 1 : doc.lines;
  // 줄 머리에서 끝난 선택은 그 줄을 넣지 않는다
  const endsAtLineStart = to > from && doc.lineAt(to).from === to;
  const lastPosition = endsAtLineStart ? to - 1 : to;
  const start = Math.min(doc.lineAt(from).number, lastLine);
  const end = Math.min(doc.lineAt(lastPosition).number, lastLine);
  return { start, end: Math.max(start, end) };
}

export function isSameRange(left: LineRange, right: LineRange): boolean {
  return left.start === right.start && left.end === right.end;
}
