/** 원본과 고친 글을 견준 한 줄입니다. text 는 줄 머리에 +, -, 빈칸을 붙인 글이에요(색 없이도 읽히게). */
export interface DiffRow {
  readonly kind: "add" | "del" | "ctx" | "hunk";
  readonly text: string;
  // 고친 글에서 몇 번째 줄인지. 뺀 줄과 구간 머리는 null
  readonly line: number | null;
}

export interface LineDiff {
  readonly rows: readonly DiffRow[];
  readonly added: number;
  readonly removed: number;
}

// ponytail: 가운데(앞뒤 같은 줄을 뗀 나머지)가 이보다 크면 줄을 맞춰 보지 않고 「모두 빼고 모두 더함」으로 보여 준다.
// 표(줄 수 × 줄 수)가 메모리를 넘지 않게 하는 한도다. 큰 파일을 통째로 갈아엎는 일이 잦아지면 Myers 알고리즘으로 바꾼다
const MAX_CELLS: number = 4_000_000;

interface Op {
  readonly kind: "add" | "del" | "ctx";
  readonly text: string;
}

// 두 줄 목록의 가장 긴 공통 부분(LCS)을 따라 더한 줄과 뺀 줄을 가른다
function opsOf(before: readonly string[], after: readonly string[]): Op[] {
  let head: number = 0;
  while (head < before.length && head < after.length && before[head] === after[head]) {
    head += 1;
  }
  let tail: number = 0;
  while (tail < before.length - head && tail < after.length - head && before[before.length - 1 - tail] === after[after.length - 1 - tail]) {
    tail += 1;
  }
  const left: readonly string[] = before.slice(head, before.length - tail);
  const right: readonly string[] = after.slice(head, after.length - tail);
  const middle: Op[] = [];
  if (left.length * right.length > MAX_CELLS) {
    middle.push(...left.map((text: string): Op => ({ kind: "del", text: text })), ...right.map((text: string): Op => ({ kind: "add", text: text })));
  } else {
    const width: number = right.length + 1;
    // length[i * width + j] = left[i..] 와 right[j..] 의 가장 긴 공통 줄 수
    const length: Uint32Array = new Uint32Array((left.length + 1) * width);
    for (let i: number = left.length - 1; i >= 0; i -= 1) {
      for (let j: number = right.length - 1; j >= 0; j -= 1) {
        length[i * width + j] = left[i] === right[j]
          ? length[(i + 1) * width + j + 1] + 1
          : Math.max(length[(i + 1) * width + j], length[i * width + j + 1]);
      }
    }
    let i: number = 0;
    let j: number = 0;
    while (i < left.length || j < right.length) {
      if (i < left.length && j < right.length && left[i] === right[j]) {
        middle.push({ kind: "ctx", text: left[i] });
        i += 1;
        j += 1;
      } else if (i < left.length && (j === right.length || length[(i + 1) * width + j] >= length[i * width + j + 1])) {
        middle.push({ kind: "del", text: left[i] });
        i += 1;
      } else {
        middle.push({ kind: "add", text: right[j] });
        j += 1;
      }
    }
  }
  const same = (text: string): Op => ({ kind: "ctx", text: text });
  return [...before.slice(0, head).map(same), ...middle, ...after.slice(after.length - tail).map(same)];
}

const linesOf = (text: string): string[] => (text === "" ? [] : text.replace(/\n$/, "").split("\n"));

/**
 * 원본과 고친 글의 차이를 GitHub 의 diff 처럼 줄마다 나눕니다. 바뀐 곳 앞뒤로 context 줄만 남기고, 구간마다 @@ 머리를 둬요.
 * 바뀐 줄이 없으면 rows 가 비어요.
 */
export function diffLines(before: string, after: string, context: number = 3): LineDiff {
  const ops: Op[] = opsOf(linesOf(before), linesOf(after));
  // 바뀐 줄에서 context 안에 있는 줄만 남긴다
  const keep: boolean[] = ops.map(() => false);
  ops.forEach((op: Op, index: number) => {
    if (op.kind !== "ctx") {
      for (let near: number = Math.max(0, index - context); near <= Math.min(ops.length - 1, index + context); near += 1) {
        keep[near] = true;
      }
    }
  });
  const rows: DiffRow[] = [];
  let oldLine: number = 1;
  let newLine: number = 1;
  ops.forEach((op: Op, index: number) => {
    if (keep[index]) {
      if (index === 0 || !keep[index - 1]) {
        rows.push({ kind: "hunk", text: `@@ 원본 ${oldLine}번째 줄 · 고친 뒤 ${newLine}번째 줄 @@`, line: null });
      }
      const sign: string = op.kind === "add" ? "+" : op.kind === "del" ? "-" : " ";
      rows.push({ kind: op.kind, text: `${sign}${op.text}`, line: op.kind === "del" ? null : newLine });
    }
    oldLine += op.kind === "add" ? 0 : 1;
    newLine += op.kind === "del" ? 0 : 1;
  });
  return {
    rows: rows,
    added: ops.filter((op: Op) => op.kind === "add").length,
    removed: ops.filter((op: Op) => op.kind === "del").length,
  };
}
