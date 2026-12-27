export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface ValueRange {
  readonly min: number;
  readonly max: number;
}

export const RATIO_RANGE: ValueRange = { min: 0, max: 1 };

export function getValueRange(values: readonly (number | null)[]): ValueRange {
  const present = values.filter((value) => value !== null);
  if (present.length === 0) {
    return RATIO_RANGE;
  }
  const min = Math.min(...present);
  const max = Math.max(...present);
  return min === max ? { min: min - 1, max: max + 1 } : { min: min, max: max };
}

export function makeLinePoints(values: readonly (number | null)[], width: number, height: number, range: ValueRange, inset: number): (Point | null)[] {
  const step = values.length > 1 ? (width - inset * 2) / (values.length - 1) : 0;
  const span = range.max - range.min;
  return values.map((value, index): Point | null => {
    if (value === null) {
      return null;
    }
    const x = values.length > 1 ? inset + step * index : width / 2;
    return { x: x, y: inset + (1 - (value - range.min) / span) * (height - inset * 2) };
  });
}

export function makeLinePath(points: readonly (Point | null)[]): string {
  let isDrawing = false;
  const parts: string[] = [];
  for (const point of points) {
    if (point === null) {
      isDrawing = false;
      continue;
    }
    parts.push(`${isDrawing ? "L" : "M"}${round(point.x)} ${round(point.y)}`);
    isDrawing = true;
  }
  return parts.join(" ");
}

export function getRadarPoint(index: number, count: number, value: number, center: Point, radius: number): Point {
  const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
  return { x: round(center.x + Math.cos(angle) * radius * value), y: round(center.y + Math.sin(angle) * radius * value) };
}

export function makeRadarPolygon(values: readonly (number | null)[], center: Point, radius: number): string {
  return values
    .map((value, index) => getRadarPoint(index, values.length, value ?? 0, center, radius))
    .map((point) => `${point.x},${point.y}`)
    .join(" ");
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function spreadLabels(labelYs: readonly number[], gap: number): number[] {
  const order = [...labelYs.keys()].sort((left, right) => labelYs[left] - labelYs[right]);
  const spread: number[] = [...labelYs];
  for (let position = 1; position < order.length; position += 1) {
    const above = spread[order[position - 1]];
    spread[order[position]] = Math.max(spread[order[position]], above + gap);
  }
  return spread;
}
