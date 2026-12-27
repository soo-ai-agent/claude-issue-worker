import { splitLines } from "@/features/editor/utils/code-lines";

export interface DiffRow {
  readonly kind: "add" | "del" | "ctx" | "hunk";
  readonly text: string;
  readonly line: number | null;
}

export interface LineDiff {
  readonly rows: readonly DiffRow[];
  readonly added: number;
  readonly removed: number;
}

export interface ComparedLine {
  readonly kind: "add" | "del" | "ctx";
  readonly text: string;
}

// ponytail: 메모리가 고친 줄 수의 제곱으로 늘어, 이보다 많이 고치면 모두 바뀐 것으로 본다
const MAX_EDITS = 2000;
const NEAR_LINE_COUNT = 3;
const SIGN: Record<ComparedLine["kind"], string> = { add: "+", del: "-", ctx: " " };

function makeComparedLines(kind: ComparedLine["kind"], texts: readonly string[]): ComparedLine[] {
  return texts.map((text): ComparedLine => ({ kind: kind, text: text }));
}

function isAddingStep(farthestLeft: Int32Array, center: number, diagonal: number, editCount: number): boolean {
  if (diagonal === -editCount) {
    return true;
  }
  if (diagonal === editCount) {
    return false;
  }
  return farthestLeft[center + diagonal - 1] < farthestLeft[center + diagonal + 1];
}

// Myers 의 O(ND) 방식이라, 큰 파일도 조금 고쳤으면 글자를 칠 때마다 견줘도 빠르다
function findShortestEdit(left: readonly string[], right: readonly string[]): ComparedLine[] | null {
  const maxEdits = Math.min(left.length + right.length, MAX_EDITS);
  const center = maxEdits + 1;
  const farthestLeft = new Int32Array(2 * center + 1);
  const steps: Int32Array[] = [];
  for (let editCount = 0; editCount <= maxEdits; editCount += 1) {
    steps.push(farthestLeft.slice(center - editCount - 1, center + editCount + 2));
    for (let diagonal = -editCount; diagonal <= editCount; diagonal += 2) {
      const isAdding = isAddingStep(farthestLeft, center, diagonal, editCount);
      let leftIndex = isAdding ? farthestLeft[center + diagonal + 1] : farthestLeft[center + diagonal - 1] + 1;
      let rightIndex = leftIndex - diagonal;
      while (leftIndex < left.length && rightIndex < right.length && left[leftIndex] === right[rightIndex]) {
        leftIndex += 1;
        rightIndex += 1;
      }
      farthestLeft[center + diagonal] = leftIndex;
      if (leftIndex >= left.length && rightIndex >= right.length) {
        return makeLinesFromSteps(left, right, steps);
      }
    }
  }
  return null;
}

function makeLinesFromSteps(left: readonly string[], right: readonly string[], steps: readonly Int32Array[]): ComparedLine[] {
  const linesFromEnd: ComparedLine[] = [];
  let leftIndex = left.length;
  let rightIndex = right.length;
  for (let editCount = steps.length - 1; editCount > 0; editCount -= 1) {
    const farthestLeft = steps[editCount];
    const center = editCount + 1;
    const diagonal = leftIndex - rightIndex;
    const isAdding = isAddingStep(farthestLeft, center, diagonal, editCount);
    const previousDiagonal = isAdding ? diagonal + 1 : diagonal - 1;
    const previousLeft = farthestLeft[center + previousDiagonal];
    const previousRight = previousLeft - previousDiagonal;
    const sameStart = isAdding ? previousLeft : previousLeft + 1;
    while (leftIndex > sameStart) {
      leftIndex -= 1;
      linesFromEnd.push({ kind: "ctx", text: left[leftIndex] });
    }
    linesFromEnd.push(isAdding ? { kind: "add", text: right[previousRight] } : { kind: "del", text: left[previousLeft] });
    leftIndex = previousLeft;
    rightIndex = previousRight;
  }
  return [...makeComparedLines("ctx", left.slice(0, leftIndex)), ...linesFromEnd.reverse()];
}

function countSameStart(before: readonly string[], after: readonly string[]): number {
  const maxCount = Math.min(before.length, after.length);
  let count = 0;
  while (count < maxCount && before[count] === after[count]) {
    count += 1;
  }
  return count;
}

function countSameEnd(before: readonly string[], after: readonly string[], maxCount: number): number {
  let count = 0;
  while (count < maxCount && before[before.length - 1 - count] === after[after.length - 1 - count]) {
    count += 1;
  }
  return count;
}

export function compareLines(before: readonly string[], after: readonly string[]): ComparedLine[] {
  const sameStartCount = countSameStart(before, after);
  const sameEndCount = countSameEnd(before, after, Math.min(before.length, after.length) - sameStartCount);
  const left = before.slice(sameStartCount, before.length - sameEndCount);
  const right = after.slice(sameStartCount, after.length - sameEndCount);
  return [
    ...makeComparedLines("ctx", before.slice(0, sameStartCount)),
    ...(findShortestEdit(left, right) ?? [...makeComparedLines("del", left), ...makeComparedLines("add", right)]),
    ...makeComparedLines("ctx", after.slice(after.length - sameEndCount)),
  ];
}

function splitDiffLines(text: string): string[] {
  return text === "" ? [] : splitLines(text);
}

function countLines(lines: readonly ComparedLine[], kind: ComparedLine["kind"]): number {
  return lines.filter((line) => line.kind === kind).length;
}

function markLinesNearChanges(lines: readonly ComparedLine[]): boolean[] {
  const isNear = lines.map(() => false);
  lines.forEach((line, index) => {
    if (line.kind !== "ctx") {
      isNear.fill(true, Math.max(0, index - NEAR_LINE_COUNT), index + NEAR_LINE_COUNT + 1);
    }
  });
  return isNear;
}

function makeDiffRows(lines: readonly ComparedLine[]): DiffRow[] {
  const isShown = markLinesNearChanges(lines);
  const rows: DiffRow[] = [];
  let oldLine = 1;
  let newLine = 1;
  lines.forEach((line, index) => {
    const isPartStart = index === 0 || !isShown[index - 1];
    if (isShown[index] && isPartStart) {
      rows.push({ kind: "hunk", text: `@@ 원본 ${oldLine}번째 줄 · 고친 뒤 ${newLine}번째 줄 @@`, line: null });
    }
    if (isShown[index]) {
      rows.push({ kind: line.kind, text: `${SIGN[line.kind]}${line.text}`, line: line.kind === "del" ? null : newLine });
    }
    if (line.kind !== "add") {
      oldLine += 1;
    }
    if (line.kind !== "del") {
      newLine += 1;
    }
  });
  return rows;
}

export function makeLineDiff(before: string, after: string): LineDiff {
  const lines = compareLines(splitDiffLines(before), splitDiffLines(after));
  return { rows: makeDiffRows(lines), added: countLines(lines, "add"), removed: countLines(lines, "del") };
}
