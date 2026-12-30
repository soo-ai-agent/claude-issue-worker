export interface Point {
  x: number;
  y: number;
}

interface ValueRange {
  min: number;
  max: number;
}

export const RATIO_RANGE: ValueRange = { min: 0, max: 1 };

export function getValueRange(values: (number | null)[]): ValueRange {
  const numbers = values.filter((value) => value !== null);
  if (numbers.length === 0) {
    return RATIO_RANGE;
  }
  const min = Math.min(...numbers);
  const max = Math.max(...numbers);
  return min === max ? { min: min - 1, max: max + 1 } : { min, max };
}

export function makeLinePoints(
  values: (number | null)[],
  width: number,
  height: number,
  range: ValueRange,
  inset: number,
): (Point | null)[] {
  const innerWidth = width - inset * 2;
  const innerHeight = height - inset * 2;
  return values.map((value, index) => {
    if (value === null) {
      return null;
    }
    const ratio = (value - range.min) / (range.max - range.min);
    const y = inset + (1 - ratio) * innerHeight;
    if (values.length === 1) {
      return { x: width / 2, y };
    }
    const step = innerWidth / (values.length - 1);
    return { x: inset + step * index, y };
  });
}

export function makeLinePath(points: (Point | null)[]): string {
  const parts: string[] = [];
  let isDrawing = false;
  for (const point of points) {
    if (point === null) {
      isDrawing = false;
      continue;
    }
    const command = isDrawing ? "L" : "M";
    parts.push(`${command}${round(point.x)} ${round(point.y)}`);
    isDrawing = true;
  }
  return parts.join(" ");
}

export function getRadarPoint(
  index: number,
  count: number,
  value: number,
  center: Point,
  radius: number,
): Point {
  const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
  return {
    x: round(center.x + Math.cos(angle) * radius * value),
    y: round(center.y + Math.sin(angle) * radius * value),
  };
}

export function makeRadarPolygon(values: (number | null)[], center: Point, radius: number): string {
  const corners = values.map((value, index) => {
    const point = getRadarPoint(index, values.length, value ?? 0, center, radius);
    return `${point.x},${point.y}`;
  });
  return corners.join(" ");
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function spreadLabels(labelYs: number[], gap: number): number[] {
  const spreadYs = [...labelYs];
  const indexesFromTop = [...labelYs.keys()].sort((left, right) => labelYs[left] - labelYs[right]);
  let smallestY = -Infinity;
  for (const index of indexesFromTop) {
    spreadYs[index] = Math.max(spreadYs[index], smallestY);
    smallestY = spreadYs[index] + gap;
  }
  return spreadYs;
}
