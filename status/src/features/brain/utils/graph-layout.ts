import type { GraphEdge } from "@/types/graph-edge";
import type { Point } from "@/types/point";

const IDEAL_DISTANCE: number = 60;
const ITERATIONS: number = 300;
const GRAVITY: number = 0.4;

function getTextHash(text: string): number {
  let hash: number = 2166136261;
  for (let index: number = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

// ponytail: 노드 쌍을 모두 비교해 자리를 정하므로 노드가 300개를 넘으면 느려진다
export function layoutGraph(ids: readonly string[], edges: readonly GraphEdge[]): Map<string, Point> {
  const count: number = ids.length;
  const indexById: Map<string, number> = new Map(ids.map((id: string, index: number): [string, number] => [id, index]));
  const spread: number = IDEAL_DISTANCE * Math.sqrt(count + 1);
  const xs: Float64Array = new Float64Array(count);
  const ys: Float64Array = new Float64Array(count);
  ids.forEach((id: string, index: number): void => {
    const hash: number = getTextHash(id);
    const angle: number = ((hash & 0xffff) / 0x10000) * Math.PI * 2;
    const radius: number = (0.2 + ((hash >>> 16) / 0x10000) * 0.8) * spread;
    xs[index] = Math.cos(angle) * radius;
    ys[index] = Math.sin(angle) * radius;
  });
  const springs: [number, number][] = edges.flatMap((edge: GraphEdge): [number, number][] => {
    const source: number | undefined = indexById.get(edge.source);
    const target: number | undefined = indexById.get(edge.target);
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
    const maxMove: number = (spread / 4) * (1 - step / ITERATIONS) + 0.5;
    for (let index: number = 0; index < count; index += 1) {
      const x: number = dx[index] - xs[index] * GRAVITY;
      const y: number = dy[index] - ys[index] * GRAVITY;
      const length: number = Math.sqrt(x * x + y * y);
      if (length > 0) {
        const move: number = Math.min(length, maxMove) / length;
        xs[index] += x * move;
        ys[index] += y * move;
      }
    }
  }
  return new Map(ids.map((id: string, index: number): [string, Point] => [id, { x: xs[index], y: ys[index] }]));
}

export function fitToBox(points: ReadonlyMap<string, Point>, width: number, height: number, padding: number): Map<string, Point> {
  const values: Point[] = [...points.values()];
  const left: number = Math.min(...values.map((point: Point): number => point.x));
  const right: number = Math.max(...values.map((point: Point): number => point.x));
  const top: number = Math.min(...values.map((point: Point): number => point.y));
  const bottom: number = Math.max(...values.map((point: Point): number => point.y));
  const scale: number = Math.min((width - padding * 2) / (right - left || 1), (height - padding * 2) / (bottom - top || 1), 3);
  const offsetX: number = width / 2 - ((left + right) / 2) * scale;
  const offsetY: number = height / 2 - ((top + bottom) / 2) * scale;
  return new Map([...points].map(([id, point]: [string, Point]): [string, Point] => [
    id, { x: point.x * scale + offsetX, y: point.y * scale + offsetY },
  ]));
}

export interface LabelBox {
  readonly id: string;
  readonly centerX: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export function guessTextWidth(text: string, fontSize: number): number {
  let width: number = 0;
  for (const letter of text) {
    width += letter > "\u2e7f" ? fontSize : fontSize * 0.6;
  }
  return width;
}

export function pickFreeLabels(boxes: readonly LabelBox[]): Set<string> {
  const placed: LabelBox[] = [];
  for (const box of boxes) {
    const isFree: boolean = placed.every((other: LabelBox): boolean => (
      Math.abs(box.centerX - other.centerX) >= (box.width + other.width) / 2
      || box.top >= other.top + other.height
      || other.top >= box.top + box.height
    ));
    if (isFree) {
      placed.push(box);
    }
  }
  return new Set(placed.map((box: LabelBox): string => box.id));
}
