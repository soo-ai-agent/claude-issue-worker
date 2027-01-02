import { getDiffLineKind, type DiffLineKind } from "@/utils/diff-lines";
import type { LineRange } from "@/utils/line-range";

const GAP_LINE: string = "⋯";

// 예: "@@ -20,2 +21,2 @@ function f() {" 에서 바뀐 뒤 파일의 첫 줄 번호 21
const HUNK_START_LINE: RegExp = /^@@ -\d+(?:,\d+)? \+(\d+)/;

export interface CodeRow {
  shownText: string;
  code: string;
  lineNumber: number | null;
  kind: DiffLineKind;
}

export function readPatchRows(patch: string): CodeRow[] {
  const rows: CodeRow[] = [];
  let nextLineNumber: number = 0;
  for (const text of patch.split("\n")) {
    const kind: DiffLineKind = getDiffLineKind(text);
    const hunkStart: RegExpExecArray | null = HUNK_START_LINE.exec(text);
    if (hunkStart !== null) {
      nextLineNumber = Number(hunkStart[1]);
    }
    // git 은 patch 에 파일의 줄이 아닌 "\ No newline at end of file" 을 섞는다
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
  let previousLineNumber: number = 0;
  for (const row of rows) {
    if (row.lineNumber === null || row.lineNumber < range.start || row.lineNumber > range.end) {
      continue;
    }
    if (code.length > 0 && row.lineNumber !== previousLineNumber + 1) {
      code.push(GAP_LINE);
    }
    code.push(row.code);
    previousLineNumber = row.lineNumber;
  }
  return code;
}
