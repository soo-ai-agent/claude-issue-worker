import type { Text } from "@codemirror/state";

import type { LineRange } from "@/utils/line-range";

export function rangeOfSelection(doc: Text, from: number, to: number): LineRange {
  const last: number = doc.lines > 1 && doc.line(doc.lines).length === 0 ? doc.lines - 1 : doc.lines;
  const first: number = Math.min(doc.lineAt(from).number, last);
  const endLine: number = doc.lineAt(to > from && doc.lineAt(to).from === to ? to - 1 : to).number;
  return { start: first, end: Math.max(first, Math.min(endLine, last)) };
}
