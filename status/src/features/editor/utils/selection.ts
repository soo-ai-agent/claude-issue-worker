import type { Text } from "@codemirror/state";

import type { LineRange } from "@/utils/line-range";

export function getSelectedRange(doc: Text, from: number, to: number): LineRange {
  const lastLine: number = doc.lines > 1 && doc.line(doc.lines).length === 0 ? doc.lines - 1 : doc.lines;
  const firstLine: number = Math.min(doc.lineAt(from).number, lastLine);
  const endLine: number = doc.lineAt(to > from && doc.lineAt(to).from === to ? to - 1 : to).number;
  return { start: firstLine, end: Math.max(firstLine, Math.min(endLine, lastLine)) };
}
