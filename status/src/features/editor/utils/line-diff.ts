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

// ponytail: 가운데(앞뒤 같은 줄을 뗀 나머지)에서 더하고 뺀 줄이 이보다 많으면 줄을 맞춰 보지 않고 「모두 빼고 모두 더함」으로 보여 준다.
// 걸음마다 남기는 기록(더하고 뺀 줄 수의 제곱만큼)이 메모리를 넘지 않게 하는 한도다(2000 이면 16MB 쯤)
const MAX_EDITS: number = 2000;

export interface Op {
  readonly kind: "add" | "del" | "ctx";
  readonly text: string;
}

// Myers 의 O(ND) 방식. 걸리는 시간이 파일 크기가 아니라 더하고 뺀 줄 수(D)에 비례해, 큰 파일을 조금 고쳤을 때 글자마다 불러도 빠르다.
// 한도 안에 길을 찾지 못하면 null
function shortestEdit(left: readonly string[], right: readonly string[]): Op[] | null {
  const max: number = Math.min(left.length + right.length, MAX_EDITS);
  // reach[max + 1 + k] = 대각선 k(= x - y) 에서 가장 멀리 간 x. x 는 left, y 는 right 에서 지나온 줄 수
  const reach: Int32Array = new Int32Array(2 * max + 3);
  // steps[d] = d 번째 걸음을 떼기 전의 reach 중 대각선 -d-1 부터 d+1 까지
  const steps: Int32Array[] = [];
  for (let d: number = 0; d <= max; d += 1) {
    steps.push(reach.slice(max - d, max + d + 3));
    for (let k: number = -d; k <= d; k += 2) {
      const isDown: boolean = k === -d || (k !== d && reach[max + k] < reach[max + k + 2]);
      let x: number = isDown ? reach[max + k + 2] : reach[max + k] + 1;
      let y: number = x - k;
      while (x < left.length && y < right.length && left[x] === right[y]) {
        x += 1;
        y += 1;
      }
      reach[max + 1 + k] = x;
      if (x >= left.length && y >= right.length) {
        return walkBack(left, right, steps);
      }
    }
  }
  return null;
}

// 끝에서 처음으로 걸음을 되짚어 더한 줄, 뺀 줄, 같은 줄을 앞에서부터의 순서로 돌려준다
function walkBack(left: readonly string[], right: readonly string[], steps: readonly Int32Array[]): Op[] {
  const ops: Op[] = [];
  let x: number = left.length;
  let y: number = right.length;
  for (let d: number = steps.length - 1; d >= 0; d -= 1) {
    // before[d + 1 + k] = 이 걸음을 떼기 전 대각선 k 의 x
    const before: Int32Array = steps[d];
    const k: number = x - y;
    const isDown: boolean = k === -d || (k !== d && before[d + k] < before[d + k + 2]);
    const fromX: number = d === 0 ? 0 : isDown ? before[d + k + 2] : before[d + k];
    const fromY: number = d === 0 ? 0 : fromX - (isDown ? k + 1 : k - 1);
    while (x > fromX + (d === 0 || isDown ? 0 : 1) && y > fromY + (d === 0 || !isDown ? 0 : 1)) {
      x -= 1;
      y -= 1;
      ops.push({ kind: "ctx", text: left[x] });
    }
    if (d > 0) {
      ops.push(isDown ? { kind: "add", text: right[fromY] } : { kind: "del", text: left[fromX] });
    }
    x = fromX;
    y = fromY;
  }
  return ops.reverse();
}

/** 두 줄 목록에서 더한 줄과 뺀 줄을 가장 적게 잡아 가릅니다. 같은 줄은 ctx 예요. */
export function opsOf(before: readonly string[], after: readonly string[]): Op[] {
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
  const middle: Op[] = shortestEdit(left, right)
    ?? [...left.map((text: string): Op => ({ kind: "del", text: text })), ...right.map((text: string): Op => ({ kind: "add", text: text }))];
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
  const keep: boolean[] = ops.map((): boolean => false);
  ops.forEach((op: Op, index: number): void => {
    if (op.kind !== "ctx") {
      for (let near: number = Math.max(0, index - context); near <= Math.min(ops.length - 1, index + context); near += 1) {
        keep[near] = true;
      }
    }
  });
  const rows: DiffRow[] = [];
  let oldLine: number = 1;
  let newLine: number = 1;
  ops.forEach((op: Op, index: number): void => {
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
    added: ops.filter((op: Op): boolean => op.kind === "add").length,
    removed: ops.filter((op: Op): boolean => op.kind === "del").length,
  };
}
