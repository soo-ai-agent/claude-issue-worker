import type { EditorState, Line, Text } from "@codemirror/state";

import type { LineRange } from "@/utils/line-range";

export interface Cursor {
  readonly line: number;
  readonly column: number;
}

export function getCursor(state: EditorState): Cursor {
  const position: number = state.selection.main.head;
  const line: Line = state.doc.lineAt(position);
  return { line: line.number, column: position - line.from + 1 };
}

export function isSameCursor(left: Cursor, right: Cursor): boolean {
  return left.line === right.line && left.column === right.column;
}

export function getSelectedRange(doc: Text, from: number, to: number): LineRange {
  const hasEmptyLastLine: boolean = doc.lines > 1 && doc.line(doc.lines).length === 0;
  const lastLine: number = hasEmptyLastLine ? doc.lines - 1 : doc.lines;
  const endsAtLineStart: boolean = to > from && doc.lineAt(to).from === to;
  const startLine: number = Math.min(doc.lineAt(from).number, lastLine);
  const endLine: number = Math.min(doc.lineAt(endsAtLineStart ? to - 1 : to).number, lastLine);
  return { start: startLine, end: Math.max(startLine, endLine) };
}

export function isSameRange(left: LineRange, right: LineRange): boolean {
  return left.start === right.start && left.end === right.end;
}
