import { getDiffLineKind } from "@/utils/diff-lines";
import type { LineRange } from "@/utils/line-range";

const GAP_LINE: string = "⋯";

// 예: "@@ -20,2 +21,2 @@ function f() {" 에서 바뀐 뒤 파일의 첫 줄 번호 21
const HUNK_START_LINE: RegExp = /^@@ -\d+(?:,\d+)? \+(\d+)/;

export interface CodeRow {
  shownText: string;
  code: string;
  lineNumber: number | null;
  kind: "add" | "del" | "hunk" | "ctx";
}

export function readPatchRows(patch: string): CodeRow[] {
  const rows: CodeRow[] = [];
  let nextLineNumber: number = 0;
  for (const text of patch.split("\n")) {
    const kind: "del" | "add" | "hunk" | "ctx" = getDiffLineKind(text) ?? "ctx";
    if (kind === "hunk") {
      nextLineNumber = Number(HUNK_START_LINE.exec(text)?.[1] ?? 0);
    }
    // "\ No newline at end of file" 은 파일의 줄이 아니다
    const isInFile: boolean = (kind === "add" || kind === "ctx") && !text.startsWith("\\");
    rows.push({
      shownText: text,
      code: text.slice(1),
      lineNumber: isInFile ? nextLineNumber : null,
      kind,
    });
    if (isInFile) {
      nextLineNumber += 1;
    }
  }
  return rows;
}

export function getPickedRange(current: LineRange | null, line: number, isShiftPressed: boolean): LineRange {
  if (!isShiftPressed || current === null) {
    return { start: line, end: line };
  }
  return { start: Math.min(current.start, line), end: Math.max(current.start, line) };
}

export function getCodeInRange(rows: readonly CodeRow[], range: LineRange): string[] {
  const code: string[] = [];
  let previousLineNumber: number | null = null;
  for (const row of rows) {
    if (row.lineNumber === null || row.lineNumber < range.start || row.lineNumber > range.end) {
      continue;
    }
    if (previousLineNumber !== null && row.lineNumber !== previousLineNumber + 1) {
      code.push(GAP_LINE);
    }
    code.push(row.code);
    previousLineNumber = row.lineNumber;
  }
  return code;
}
