// 커밋의 patch 를 화면에 그릴 줄로 바꾸고, 그 가운데 고른 줄의 코드를 꺼낸다
import { getDiffLineKind } from "@/utils/diff-lines";
import type { LineRange } from "@/utils/line-range";

const GAP_LINE = "⋯";

// 예: "@@ -20,2 +21,2 @@ function f() {" 에서 바뀐 뒤 파일의 첫 줄 번호 21
const HUNK_START_LINE = /^@@ -\d+(?:,\d+)? \+(\d+)/;

export interface CodeRow {
  shownText: string;
  // 줄 맨 앞의 +, -, 빈칸을 뺀 코드
  code: string;
  // 바뀐 뒤 파일의 줄 번호. 지운 줄처럼 그 파일에 없는 줄은 null
  lineNumber: number | null;
  kind: "add" | "del" | "hunk" | "ctx";
}

export function readPatchRows(patch: string): CodeRow[] {
  const rows: CodeRow[] = [];
  let nextLineNumber = 0;
  for (const text of patch.split("\n")) {
    const kind = getDiffLineKind(text) ?? "ctx";
    if (kind === "hunk") {
      nextLineNumber = Number(HUNK_START_LINE.exec(text)?.[1] ?? 0);
    }
    // "\ No newline at end of file" 은 파일의 줄이 아니다
    const isInFile = (kind === "add" || kind === "ctx") && !text.startsWith("\\");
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

// Shift 를 누르고 고르면 먼저 고른 줄부터 지금 누른 줄까지 고른다
export function getPickedRange(
  current: LineRange | null,
  line: number,
  isShiftPressed: boolean,
): LineRange {
  if (!isShiftPressed || current === null) {
    return { start: line, end: line };
  }
  return { start: Math.min(current.start, line), end: Math.max(current.start, line) };
}

// 고른 줄 사이에 화면에 없는 줄이 있으면 그 자리에 ⋯ 를 넣는다
export function getCodeInRange(rows: CodeRow[], range: LineRange): string[] {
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
