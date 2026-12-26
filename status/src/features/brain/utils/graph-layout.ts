import type { GraphEdge } from "@/types/graph-edge";
import type { Point } from "@/types/point";

// 선으로 이은 두 노드가 쉬려는 거리
const IDEAL_DISTANCE: number = 60;
const ITERATIONS: number = 300;
const GRAVITY: number = 0.4;

/** 이름의 FNV-1a 해시입니다. 같은 이름은 늘 같은 자리에서 출발해 그래프가 열 때마다 같은 모양이 됩니다. */
function hashOf(text: string): number {
  let hash: number = 2166136261;
  for (let index: number = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * 힘 방향 배치(Fruchterman–Reingold)로 노드 자리를 정합니다. 노드끼리는 밀고, 선은 당기고,
 * 가운데로 조금 끌어 떨어진 노드가 멀리 가지 않게 합니다. 난수 없이 정해진 횟수만 돌아 늘 같은 결과입니다.
 * 노드 쌍을 모두 보므로 O(n²) 이고, 300개 안팎에 맞춥니다.
 *
 * @param ids - 노드 id.
 * @param edges - 노드 사이 선.
 * @returns id 마다 자리. 가운데가 대략 (0, 0) 입니다.
 */
export function layoutGraph(ids: readonly string[], edges: readonly GraphEdge[]): Map<string, Point> {
  const count: number = ids.length;
  const indexOf: Map<string, number> = new Map(ids.map((id: string, index: number): [string, number] => [id, index]));
  const spread: number = IDEAL_DISTANCE * Math.sqrt(count + 1);
  const xs: Float64Array = new Float64Array(count);
  const ys: Float64Array = new Float64Array(count);
  ids.forEach((id: string, index: number): void => {
    const hash: number = hashOf(id);
    const angle: number = ((hash & 0xffff) / 0x10000) * Math.PI * 2;
    const radius: number = (0.2 + ((hash >>> 16) / 0x10000) * 0.8) * spread;
    xs[index] = Math.cos(angle) * radius;
    ys[index] = Math.sin(angle) * radius;
  });
  const springs: [number, number][] = edges.flatMap((edge: GraphEdge): [number, number][] => {
    const source: number | undefined = indexOf.get(edge.source);
    const target: number | undefined = indexOf.get(edge.target);
    return source === undefined || target === undefined || source === target ? [] : [[source, target]];
  });

  const dx: Float64Array = new Float64Array(count);
  const dy: Float64Array = new Float64Array(count);
  for (let step: number = 0; step < ITERATIONS; step += 1) {
    dx.fill(0);
    dy.fill(0);
    for (let left: number = 0; left < count; left += 1) {
      for (let right: number = left + 1; right < count; right += 1) {
        let x: number = xs[left] - xs[right];
        let y: number = ys[left] - ys[right];
        if (x === 0 && y === 0) {
          // 같은 자리에서 시작한 두 노드를 순서로 갈라 놓는다
          x = 0.01 * (right - left);
          y = 0.01;
        }
        const distanceSquared: number = x * x + y * y;
        const push: number = (IDEAL_DISTANCE * IDEAL_DISTANCE) / distanceSquared;
        dx[left] += x * push;
        dy[left] += y * push;
        dx[right] -= x * push;
        dy[right] -= y * push;
      }
    }
    for (const [source, target] of springs) {
      const x: number = xs[source] - xs[target];
      const y: number = ys[source] - ys[target];
      const distance: number = Math.sqrt(x * x + y * y) || 0.01;
      const pull: number = distance / IDEAL_DISTANCE;
      dx[source] -= x * pull;
      dy[source] -= y * pull;
      dx[target] += x * pull;
      dy[target] += y * pull;
    }
    // 처음에는 크게, 갈수록 작게 움직여 한자리에 가라앉게 한다
    const temperature: number = (spread / 4) * (1 - step / ITERATIONS) + 0.5;
    for (let index: number = 0; index < count; index += 1) {
      const x: number = dx[index] - xs[index] * GRAVITY;
      const y: number = dy[index] - ys[index] * GRAVITY;
      const length: number = Math.sqrt(x * x + y * y);
      if (length > 0) {
        const move: number = Math.min(length, temperature) / length;
        xs[index] += x * move;
        ys[index] += y * move;
      }
    }
  }
  return new Map(ids.map((id: string, index: number): [string, Point] => [id, { x: xs[index], y: ys[index] }]));
}

/**
 * 자리들을 가로 width, 세로 height 상자 안에 가로세로 비율을 지켜 맞춥니다. 노드가 몇 개든 글자 크기가 같아 보이게 합니다.
 *
 * @param points - layoutGraph 의 결과.
 * @param width - 상자 너비.
 * @param height - 상자 높이.
 * @param padding - 가장자리 여백.
 */
export function fitToBox(points: ReadonlyMap<string, Point>, width: number, height: number, padding: number): Map<string, Point> {
  const values: Point[] = [...points.values()];
  const left: number = Math.min(...values.map((point: Point): number => point.x));
  const right: number = Math.max(...values.map((point: Point): number => point.x));
  const top: number = Math.min(...values.map((point: Point): number => point.y));
  const bottom: number = Math.max(...values.map((point: Point): number => point.y));
  // 노드가 하나이거나 한 줄이면 폭이 0 이라 1 로 나눈다
  const scale: number = Math.min((width - padding * 2) / (right - left || 1), (height - padding * 2) / (bottom - top || 1), 3);
  const offsetX: number = width / 2 - ((left + right) / 2) * scale;
  const offsetY: number = height / 2 - ((top + bottom) / 2) * scale;
  return new Map([...points].map(([id, point]: [string, Point]): [string, Point] => [
    id, { x: point.x * scale + offsetX, y: point.y * scale + offsetY },
  ]));
}

/** 이름표 하나가 차지하는 네모입니다. x 는 가운데, y 는 위쪽 끝이에요. */
export interface LabelBox {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * 글자 수로 어림한 글 너비입니다. 한글처럼 넓은 글자는 글자 크기만큼, 영문과 숫자는 그 0.6배로 봅니다.
 * ponytail: 실제 글꼴을 재지 않고 어림한다. 이름표가 겹치는지 가리는 데는 이 정도면 된다.
 */
export function textWidthOf(text: string, fontSize: number): number {
  let width: number = 0;
  for (const letter of text) {
    width += letter > "\u2e7f" ? fontSize : fontSize * 0.6;
  }
  return width;
}

/**
 * 앞에서부터 차례로, 먼저 놓은 이름표와 겹치지 않는 것만 고릅니다. 앞에 올수록 먼저 자리를 얻어요.
 *
 * @param boxes - 놓고 싶은 이름표. 중요한 것부터 적습니다.
 * @returns 놓을 이름표의 id.
 */
export function pickFreeLabels(boxes: readonly LabelBox[]): Set<string> {
  const placed: LabelBox[] = [];
  for (const box of boxes) {
    const isFree: boolean = placed.every((other: LabelBox): boolean => (
      Math.abs(box.x - other.x) >= (box.width + other.width) / 2
      || box.y >= other.y + other.height
      || other.y >= box.y + box.height
    ));
    if (isFree) {
      placed.push(box);
    }
  }
  return new Set(placed.map((box: LabelBox): string => box.id));
}
