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

export interface Op {
  readonly kind: "add" | "del" | "ctx";
  readonly text: string;
}

// Myers 의 O(ND) 방식이라, 큰 파일도 조금 고쳤으면 글자를 칠 때마다 견줘도 빠르다
function shortestEdit(left: readonly string[], right: readonly string[]): Op[] | null {
  const max: number = Math.min(left.length + right.length, MAX_EDITS);
  const reach: Int32Array = new Int32Array(2 * max + 3);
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

function walkBack(left: readonly string[], right: readonly string[], steps: readonly Int32Array[]): Op[] {
  const ops: Op[] = [];
  let x: number = left.length;
  let y: number = right.length;
  for (let d: number = steps.length - 1; d >= 0; d -= 1) {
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

export function diffLines(before: string, after: string, context: number = 3): LineDiff {
  const ops: Op[] = opsOf(linesOf(before), linesOf(after));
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
