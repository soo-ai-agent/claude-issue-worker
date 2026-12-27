// 고치기 전과 뒤의 글을 줄마다 견줘, 더한 줄과 뺀 줄을 찾는다
import { splitLines } from "@/features/editor/utils/code-lines";

export interface DiffRow {
  // hunk 는 떨어진 구간이 시작하는 곳을 알리는 줄, ctx 는 바뀌지 않은 줄이다
  kind: "add" | "del" | "ctx" | "hunk";
  text: string;
  line: number | null;
}

interface LineDiff {
  rows: DiffRow[];
  added: number;
  removed: number;
}

interface ComparedLine {
  kind: "add" | "del" | "ctx";
  text: string;
}

const NEAR_LINE_COUNT = 3;
const SIGN: Record<ComparedLine["kind"], string> = { add: "+", del: "-", ctx: " " };

export function makeLineDiff(before: string, after: string): LineDiff {
  const lines = compareLines(splitDiffLines(before), splitDiffLines(after));
  return {
    rows: makeDiffRows(lines),
    added: lines.filter((line) => line.kind === "add").length,
    removed: lines.filter((line) => line.kind === "del").length,
  };
}

function splitDiffLines(text: string): string[] {
  return text === "" ? [] : splitLines(text);
}

// 바뀐 줄과 그 앞뒤 세 줄만 남긴다
function makeDiffRows(lines: ComparedLine[]): DiffRow[] {
  const isShown = markLinesNearChanges(lines);
  const rows: DiffRow[] = [];
  let oldLine = 1;
  let newLine = 1;
  lines.forEach((line, index) => {
    const isPartStart = index === 0 || !isShown[index - 1];
    if (isShown[index] && isPartStart) {
      const text = `@@ 원본 ${oldLine}번째 줄 · 고친 뒤 ${newLine}번째 줄 @@`;
      rows.push({ kind: "hunk", text, line: null });
    }
    if (isShown[index]) {
      const text = `${SIGN[line.kind]}${line.text}`;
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

function markLinesNearChanges(lines: ComparedLine[]): boolean[] {
  const isNear = lines.map(() => false);
  lines.forEach((line, index) => {
    if (line.kind !== "ctx") {
      const start = Math.max(0, index - NEAR_LINE_COUNT);
      const end = index + NEAR_LINE_COUNT + 1;
      isNear.fill(true, start, end);
    }
  });
  return isNear;
}

// 앞과 뒤의 같은 줄은 떼어 두고, 달라진 가운데만 견준다
export function compareLines(before: string[], after: string[]): ComparedLine[] {
  const shorterLength = Math.min(before.length, after.length);
  const startCount = countSameStart(before, after, shorterLength);
  const endCount = countSameEnd(before, after, shorterLength - startCount);
  const left = before.slice(startCount, before.length - endCount);
  const right = after.slice(startCount, after.length - endCount);
  const middle = findShortestEdit(left, right) ?? [
    ...makeComparedLines("del", left),
    ...makeComparedLines("add", right),
  ];
  return [
    ...makeComparedLines("ctx", before.slice(0, startCount)),
    ...middle,
    ...makeComparedLines("ctx", after.slice(after.length - endCount)),
  ];
}

function makeComparedLines(kind: ComparedLine["kind"], texts: string[]): ComparedLine[] {
  return texts.map((text) => ({ kind, text }));
}

function countSameStart(before: string[], after: string[], maxCount: number): number {
  let count = 0;
  while (count < maxCount && before[count] === after[count]) {
    count += 1;
  }
  return count;
}

function countSameEnd(before: string[], after: string[], maxCount: number): number {
  let count = 0;
  while (count < maxCount && before.at(-1 - count) === after.at(-1 - count)) {
    count += 1;
  }
  return count;
}

// 아래는 가장 적게 고쳐 left 를 right 로 만드는 길을 찾는 계산이다(Myers 의 O(ND) 방식).
// 큰 파일도 조금 고쳤으면 글자를 칠 때마다 견줘도 빠르다.
//
// left 를 가로로, right 를 세로로 놓은 바둑판을 생각하면 된다.
// 오른쪽으로 한 칸은 줄을 빼는 것, 아래로 한 칸은 줄을 더하는 것, 대각선은 같은 줄이라 거저 가는 것이다.
// diagonal 은 대각선의 번호(가로 - 세로)이고, farthestLeft 는 대각선마다 가장 멀리 간 가로 위치다.

// ponytail: 메모리가 고친 줄 수의 제곱으로 늘어, 이보다 많이 고치면 모두 바뀐 것으로 본다
const MAX_EDITS = 2000;

function findShortestEdit(left: string[], right: string[]): ComparedLine[] | null {
  const maxEdits = Math.min(left.length + right.length, MAX_EDITS);
  // 대각선 번호는 음수일 수 있어 배열의 가운데를 0번으로 쓴다
  const center = maxEdits + 1;
  const farthestLeft = new Int32Array(2 * center + 1);
  const steps: Int32Array[] = [];
  for (let editCount = 0; editCount <= maxEdits; editCount += 1) {
    steps.push(farthestLeft.slice(center - editCount - 1, center + editCount + 2));
    for (let diagonal = -editCount; diagonal <= editCount; diagonal += 2) {
      const isAdding = isAddingStep(farthestLeft, center, diagonal, editCount);
      let leftIndex = isAdding
        ? farthestLeft[center + diagonal + 1]
        : farthestLeft[center + diagonal - 1] + 1;
      let rightIndex = leftIndex - diagonal;
      while (
        leftIndex < left.length &&
        rightIndex < right.length &&
        left[leftIndex] === right[rightIndex]
      ) {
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

// 이 대각선에 줄을 더해서 왔는지, 빼서 왔는지. 더 멀리 간 쪽에서 온 것으로 본다
function isAddingStep(
  farthestLeft: Int32Array,
  center: number,
  diagonal: number,
  editCount: number,
): boolean {
  if (diagonal === -editCount) {
    return true;
  }
  if (diagonal === editCount) {
    return false;
  }
  return farthestLeft[center + diagonal - 1] < farthestLeft[center + diagonal + 1];
}

// 끝에서 처음으로 걸어온 길을 되짚으며 줄을 모은다
function makeLinesFromSteps(left: string[], right: string[], steps: Int32Array[]): ComparedLine[] {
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
