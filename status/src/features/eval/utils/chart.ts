import type { Point } from "@/types/shared";

export interface ValueRange {
  min: number;
  max: number;
}

export const RATIO_RANGE: ValueRange = { min: 0, max: 1 };

export function getValueRange(values: readonly (number | null)[]): ValueRange {
  const numbers: number[] = values.filter((value: number | null): value is number => value !== null);
  if (numbers.length === 0) {
    return RATIO_RANGE;
  }
  const min: number = Math.min(...numbers);
  const max: number = Math.max(...numbers);
  return min === max ? { min: min - 1, max: max + 1 } : { min, max };
}

export function makeLinePoints(values: readonly (number | null)[], width: number, height: number, range: ValueRange, inset: number): (Point | null)[] {
  const innerWidth: number = width - inset * 2;
  const innerHeight: number = height - inset * 2;
  return values.map((value: number | null, index: number) => {
    if (value === null) {
      return null;
    }
    const ratio: number = (value - range.min) / (range.max - range.min);
    const y: number = inset + (1 - ratio) * innerHeight;
    if (values.length === 1) {
      return { x: width / 2, y };
    }
    const step: number = innerWidth / (values.length - 1);
    return { x: inset + step * index, y };
  });
}

export function makeLinePath(points: readonly (Point | null)[]): string {
  const parts: string[] = [];
  let isDrawing: boolean = false;
  for (const point of points) {
    if (point === null) {
      isDrawing = false;
      continue;
    }
    const command: "L" | "M" = isDrawing ? "L" : "M";
    parts.push(`${command}${round(point.x)} ${round(point.y)}`);
    isDrawing = true;
  }
  return parts.join(" ");
}

export function getRadarPoint(index: number, count: number, value: number, center: Point, radius: number): Point {
  const angle: number = (Math.PI * 2 * index) / count - Math.PI / 2;
  return {
    x: round(center.x + Math.cos(angle) * radius * value),
    y: round(center.y + Math.sin(angle) * radius * value),
  };
}

export function makeRadarPolygon(values: readonly (number | null)[], center: Point, radius: number): string {
  const corners: string[] = values.map((value: number | null, index: number): string => {
    const point: Point = getRadarPoint(index, values.length, value ?? 0, center, radius);
    return `${point.x},${point.y}`;
  });
  return corners.join(" ");
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function spreadLabels(labelYs: readonly number[], gap: number): number[] {
  const spreadYs: number[] = [...labelYs];
  const indexesFromTop: number[] = [...labelYs.keys()].sort((left: number, right: number): number => labelYs[left] - labelYs[right]);
  let smallestY: number = -Infinity;
  for (const index of indexesFromTop) {
    spreadYs[index] = Math.max(spreadYs[index], smallestY);
    smallestY = spreadYs[index] + gap;
  }
  return spreadYs;
}
