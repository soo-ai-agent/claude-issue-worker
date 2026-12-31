import { splitLines } from "@/features/editor/utils/code-lines";

export interface DiffRow {
  kind: "add" | "del" | "ctx" | "hunk";
  text: string;
  line: number | null;
}

export interface LineDiff {
  rows: DiffRow[];
  added: number;
  removed: number;
}

interface ComparedLine {
  kind: "add" | "del" | "ctx";
  text: string;
}

const NEAR_LINE_COUNT: number = 3;
const SIGN: Record<ComparedLine["kind"], string> = { add: "+", del: "-", ctx: " " };

export function makeLineDiff(before: string, after: string): LineDiff {
  const lines: ComparedLine[] = compareLines(listLines(before), listLines(after));
  return {
    rows: makeDiffRows(lines),
    added: lines.filter((line: ComparedLine): boolean => line.kind === "add").length,
    removed: lines.filter((line: ComparedLine): boolean => line.kind === "del").length,
  };
}

function listLines(text: string): string[] {
  return text === "" ? [] : splitLines(text);
}

function makeDiffRows(lines: readonly ComparedLine[]): DiffRow[] {
  const isShown: boolean[] = markLinesNearChanges(lines);
  const rows: DiffRow[] = [];
  let oldLine: number = 1;
  let newLine: number = 1;
  lines.forEach((line: ComparedLine, index: number): void => {
    const isPartStart: boolean = index === 0 || !isShown[index - 1];
    if (isShown[index] && isPartStart) {
      const text: string = `@@ 원본 ${oldLine}번째 줄 · 고친 뒤 ${newLine}번째 줄 @@`;
      rows.push({ kind: "hunk", text, line: null });
    }
    if (isShown[index]) {
      const text: string = `${SIGN[line.kind]}${line.text}`;
      rows.push({ kind: line.kind, text, line: line.kind === "del" ? null : newLine });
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

function markLinesNearChanges(lines: readonly ComparedLine[]): boolean[] {
  const isNear: boolean[] = lines.map((): boolean => false);
  lines.forEach((line: ComparedLine, index: number): void => {
    if (line.kind !== "ctx") {
      const start: number = Math.max(0, index - NEAR_LINE_COUNT);
      const end: number = index + NEAR_LINE_COUNT + 1;
      isNear.fill(true, start, end);
    }
  });
  return isNear;
}

export function compareLines(before: readonly string[], after: readonly string[]): ComparedLine[] {
  const shorterLength: number = Math.min(before.length, after.length);
  const startCount: number = countSameStart(before, after, shorterLength);
  const endCount: number = countSameEnd(before, after, shorterLength - startCount);
  const left: string[] = before.slice(startCount, before.length - endCount);
  const right: string[] = after.slice(startCount, after.length - endCount);
  const middle: ComparedLine[] = findShortestEdit(left, right) ?? [...makeComparedLines("del", left), ...makeComparedLines("add", right)];
  return [...makeComparedLines("ctx", before.slice(0, startCount)), ...middle, ...makeComparedLines("ctx", after.slice(after.length - endCount))];
}

function makeComparedLines(kind: ComparedLine["kind"], texts: readonly string[]): ComparedLine[] {
  return texts.map((text: string) => ({ kind, text }));
}

function countSameStart(before: readonly string[], after: readonly string[], maxCount: number): number {
  let count: number = 0;
  while (count < maxCount && before[count] === after[count]) {
    count += 1;
  }
  return count;
}

function countSameEnd(before: readonly string[], after: readonly string[], maxCount: number): number {
  let count: number = 0;
  while (count < maxCount && before.at(-1 - count) === after.at(-1 - count)) {
    count += 1;
  }
  return count;
}

// ponytail: 메모리가 고친 줄 수의 제곱으로 늘어, 이보다 많이 고치면 모두 바뀐 것으로 본다
const MAX_EDITS: number = 2000;

// Myers 의 O(ND) 방식
function findShortestEdit(left: readonly string[], right: readonly string[]): ComparedLine[] | null {
  const maxEdits: number = Math.min(left.length + right.length, MAX_EDITS);
  const zeroDiagonalIndex: number = maxEdits + 1;
  const farthestLeftByDiagonal: Int32Array<ArrayBuffer> = new Int32Array(2 * zeroDiagonalIndex + 1);
  const steps: Int32Array[] = [];
  for (let editCount: number = 0; editCount <= maxEdits; editCount += 1) {
    steps.push(farthestLeftByDiagonal.slice(zeroDiagonalIndex - editCount - 1, zeroDiagonalIndex + editCount + 2));
    for (let diagonal: number = -editCount; diagonal <= editCount; diagonal += 2) {
      const isAdding: boolean = isAddingStep(farthestLeftByDiagonal, zeroDiagonalIndex, diagonal, editCount);
      let leftIndex: number = isAdding ? farthestLeftByDiagonal[zeroDiagonalIndex + diagonal + 1] : farthestLeftByDiagonal[zeroDiagonalIndex + diagonal - 1] + 1;
      let rightIndex: number = leftIndex - diagonal;
      while (leftIndex < left.length && rightIndex < right.length && left[leftIndex] === right[rightIndex]) {
        leftIndex += 1;
        rightIndex += 1;
      }
      farthestLeftByDiagonal[zeroDiagonalIndex + diagonal] = leftIndex;
      if (leftIndex >= left.length && rightIndex >= right.length) {
        return makeLinesFromSteps(left, right, steps);
      }
    }
  }
  return null;
}

function isAddingStep(farthestLeftByDiagonal: Int32Array, zeroDiagonalIndex: number, diagonal: number, editCount: number): boolean {
  if (diagonal === -editCount) {
    return true;
  }
  if (diagonal === editCount) {
    return false;
  }
  return farthestLeftByDiagonal[zeroDiagonalIndex + diagonal - 1] < farthestLeftByDiagonal[zeroDiagonalIndex + diagonal + 1];
}

function makeLinesFromSteps(left: readonly string[], right: readonly string[], steps: readonly Int32Array[]): ComparedLine[] {
  const linesFromEnd: ComparedLine[] = [];
  let leftIndex: number = left.length;
  let rightIndex: number = right.length;
  for (let editCount: number = steps.length - 1; editCount > 0; editCount -= 1) {
    const farthestLeftByDiagonal: Int32Array<ArrayBufferLike> = steps[editCount];
    const zeroDiagonalIndex: number = editCount + 1;
    const diagonal: number = leftIndex - rightIndex;
    const isAdding: boolean = isAddingStep(farthestLeftByDiagonal, zeroDiagonalIndex, diagonal, editCount);
    const previousDiagonal: number = isAdding ? diagonal + 1 : diagonal - 1;
    const previousLeft: number = farthestLeftByDiagonal[zeroDiagonalIndex + previousDiagonal];
    const previousRight: number = previousLeft - previousDiagonal;
    const sameStart: number = isAdding ? previousLeft : previousLeft + 1;
    while (leftIndex > sameStart) {
      leftIndex -= 1;
      linesFromEnd.push({ kind: "ctx", text: left[leftIndex] });
    }
    if (isAdding) {
      linesFromEnd.push({ kind: "add", text: right[previousRight] });
    } else {
      linesFromEnd.push({ kind: "del", text: left[previousLeft] });
    }
    leftIndex = previousLeft;
    rightIndex = previousRight;
  }
  return [...makeComparedLines("ctx", left.slice(0, leftIndex)), ...linesFromEnd.reverse()];
}
