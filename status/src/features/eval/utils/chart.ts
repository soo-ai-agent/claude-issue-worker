import type { EvalPoint, Trend, TrendValue } from "@/features/eval/types";
import type { Point } from "@/types/shared";

export interface ValueRange {
  min: number;
  max: number;
}

export const RATIO_RANGE: ValueRange = { min: 0, max: 1 };

export function getValueRange(values: readonly TrendValue[]): ValueRange {
  const numbers: number[] = values.map((found: TrendValue): number => found.value);
  const min: number = Math.min(...numbers);
  const max: number = Math.max(...numbers);
  return min === max ? { min: min - 1, max: max + 1 } : { min, max };
}

export function makeTrend(points: readonly EvalPoint[], getValue: (point: EvalPoint) => number | undefined): Trend {
  const values: TrendValue[] = [];
  for (const [index, point] of points.entries()) {
    const value: number | undefined = getValue(point);
    if (value !== undefined) {
      values.push({ index, value });
    }
  }
  return { columnCount: points.length, values };
}

export interface LineBox {
  width: number;
  height: number;
  inset: number;
}

export interface LinePoint extends Point, TrendValue {
  isLastColumn: boolean;
}

export function makeLinePoints({ columnCount, values }: Trend, range: ValueRange, { width, height, inset }: LineBox): LinePoint[] {
  const innerWidth: number = width - inset * 2;
  const innerHeight: number = height - inset * 2;
  const step: number = innerWidth / (columnCount - 1);
  return values.map(({ index, value }: TrendValue): LinePoint => {
    const ratio: number = (value - range.min) / (range.max - range.min);
    return { index, value, x: inset + step * index, y: inset + (1 - ratio) * innerHeight, isLastColumn: index === columnCount - 1 };
  });
}

export function makeLinePath(points: readonly LinePoint[]): string {
  const indexes: number[] = points.map((point: LinePoint): number => point.index);
  const parts: string[] = points.map(({ index, x, y }: LinePoint): string => {
    const command: string = indexes.includes(index - 1) ? "L" : "M";
    return `${command}${round(x)} ${round(y)}`;
  });
  return parts.join(" ");
}

export function getRadarPoint(index: number, count: number, value: number, center: Point, radius: number): Point {
  const angle: number = (Math.PI * 2 * index) / count - Math.PI / 2;
  return {
    x: round(center.x + Math.cos(angle) * radius * value),
    y: round(center.y + Math.sin(angle) * radius * value),
  };
}

export function makeRadarPolygon(values: readonly number[], center: Point, radius: number): string {
  const corners: string[] = values.map((value: number, index: number): string => {
    const point: Point = getRadarPoint(index, values.length, value, center, radius);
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
