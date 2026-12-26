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

// ponytail: 메모리가 고친 줄 수의 제곱으로 늘어, 이보다 많이 고치면 모두 바뀐 것으로 본다
const MAX_EDITS: number = 2000;

export interface ComparedLine {
  readonly kind: "add" | "del" | "ctx";
  readonly text: string;
}

// Myers 의 O(ND) 방식이라, 큰 파일도 조금 고쳤으면 글자를 칠 때마다 견줘도 빠르다
function findShortestEdit(left: readonly string[], right: readonly string[]): ComparedLine[] | null {
  const maxEdits: number = Math.min(left.length + right.length, MAX_EDITS);
  const farthestX: Int32Array = new Int32Array(2 * maxEdits + 3);
  const steps: Int32Array[] = [];
  for (let editCount: number = 0; editCount <= maxEdits; editCount += 1) {
    steps.push(farthestX.slice(maxEdits - editCount, maxEdits + editCount + 3));
    for (let diagonal: number = -editCount; diagonal <= editCount; diagonal += 2) {
      const isAdding: boolean = diagonal === -editCount || (diagonal !== editCount && farthestX[maxEdits + diagonal] < farthestX[maxEdits + diagonal + 2]);
      let leftIndex: number = isAdding ? farthestX[maxEdits + diagonal + 2] : farthestX[maxEdits + diagonal] + 1;
      let rightIndex: number = leftIndex - diagonal;
      while (leftIndex < left.length && rightIndex < right.length && left[leftIndex] === right[rightIndex]) {
        leftIndex += 1;
        rightIndex += 1;
      }
      farthestX[maxEdits + 1 + diagonal] = leftIndex;
      if (leftIndex >= left.length && rightIndex >= right.length) {
        return makeLinesFromSteps(left, right, steps);
      }
    }
  }
  return null;
}

function makeLinesFromSteps(left: readonly string[], right: readonly string[], steps: readonly Int32Array[]): ComparedLine[] {
  const lines: ComparedLine[] = [];
  let leftIndex: number = left.length;
  let rightIndex: number = right.length;
  for (let editCount: number = steps.length - 1; editCount >= 0; editCount -= 1) {
    const previousX: Int32Array = steps[editCount];
    const diagonal: number = leftIndex - rightIndex;
    const isAdding: boolean = diagonal === -editCount || (diagonal !== editCount && previousX[editCount + diagonal] < previousX[editCount + diagonal + 2]);
    const startLeft: number = editCount === 0 ? 0 : isAdding ? previousX[editCount + diagonal + 2] : previousX[editCount + diagonal];
    const startRight: number = editCount === 0 ? 0 : startLeft - (isAdding ? diagonal + 1 : diagonal - 1);
    while (leftIndex > startLeft + (editCount === 0 || isAdding ? 0 : 1) && rightIndex > startRight + (editCount === 0 || !isAdding ? 0 : 1)) {
      leftIndex -= 1;
      rightIndex -= 1;
      lines.push({ kind: "ctx", text: left[leftIndex] });
    }
    if (editCount > 0) {
      lines.push(isAdding ? { kind: "add", text: right[startRight] } : { kind: "del", text: left[startLeft] });
    }
    leftIndex = startLeft;
    rightIndex = startRight;
  }
  return lines.reverse();
}

export function compareLines(before: readonly string[], after: readonly string[]): ComparedLine[] {
  let sameStartCount: number = 0;
  while (sameStartCount < before.length && sameStartCount < after.length && before[sameStartCount] === after[sameStartCount]) {
    sameStartCount += 1;
  }
  let sameEndCount: number = 0;
  while (sameEndCount < before.length - sameStartCount && sameEndCount < after.length - sameStartCount && before[before.length - 1 - sameEndCount] === after[after.length - 1 - sameEndCount]) {
    sameEndCount += 1;
  }
  const left: readonly string[] = before.slice(sameStartCount, before.length - sameEndCount);
  const right: readonly string[] = after.slice(sameStartCount, after.length - sameEndCount);
  const middle: ComparedLine[] = findShortestEdit(left, right)
    ?? [...left.map((text: string): ComparedLine => ({ kind: "del", text: text })), ...right.map((text: string): ComparedLine => ({ kind: "add", text: text }))];
  const makeSameLine = (text: string): ComparedLine => ({ kind: "ctx", text: text });
  return [...before.slice(0, sameStartCount).map(makeSameLine), ...middle, ...after.slice(after.length - sameEndCount).map(makeSameLine)];
}

const splitDiffLines = (text: string): string[] => (text === "" ? [] : text.replace(/\n$/, "").split("\n"));

export function makeLineDiff(before: string, after: string, context: number = 3): LineDiff {
  const comparedLines: ComparedLine[] = compareLines(splitDiffLines(before), splitDiffLines(after));
  const isShown: boolean[] = comparedLines.map((): boolean => false);
  comparedLines.forEach((line: ComparedLine, index: number): void => {
    if (line.kind !== "ctx") {
      for (let nearIndex: number = Math.max(0, index - context); nearIndex <= Math.min(comparedLines.length - 1, index + context); nearIndex += 1) {
        isShown[nearIndex] = true;
      }
    }
  });
  const rows: DiffRow[] = [];
  let oldLine: number = 1;
  let newLine: number = 1;
  comparedLines.forEach((line: ComparedLine, index: number): void => {
    if (isShown[index]) {
      if (index === 0 || !isShown[index - 1]) {
        rows.push({ kind: "hunk", text: `@@ 원본 ${oldLine}번째 줄 · 고친 뒤 ${newLine}번째 줄 @@`, line: null });
      }
      const sign: string = line.kind === "add" ? "+" : line.kind === "del" ? "-" : " ";
      rows.push({ kind: line.kind, text: `${sign}${line.text}`, line: line.kind === "del" ? null : newLine });
    }
    oldLine += line.kind === "add" ? 0 : 1;
    newLine += line.kind === "del" ? 0 : 1;
  });
  return {
    rows: rows,
    added: comparedLines.filter((line: ComparedLine): boolean => line.kind === "add").length,
    removed: comparedLines.filter((line: ComparedLine): boolean => line.kind === "del").length,
  };
}
