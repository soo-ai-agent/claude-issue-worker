import type { RateRow } from "@/features/eval/types/rate-row";
import { type Point, getRadarPoint } from "@/features/eval/utils/chart";

export const RADAR_WIDTH: number = 320;
export const RADAR_CENTER: Point = { x: RADAR_WIDTH / 2, y: 128 };
export const RADAR_RADIUS: number = 84;
export const RADAR_LINE_HEIGHT: number = 16;
const BOTTOM_PAD: number = 12;
const MAX_HEIGHT: number = 250;
const LABEL_GAP: number = 18;

export function getRadarLabelPoint(index: number, count: number): Point {
  const end: Point = getRadarPoint(index, count, 1, RADAR_CENTER, RADAR_RADIUS + LABEL_GAP);
  return end.y < RADAR_CENTER.y - RADAR_RADIUS ? { x: end.x, y: end.y - RADAR_LINE_HEIGHT } : end;
}

export function getLabelAnchor(label: Point): "start" | "middle" | "end" {
  if (Math.abs(label.x - RADAR_CENTER.x) < 1) {
    return "middle";
  }
  return label.x > RADAR_CENTER.x ? "start" : "end";
}

export function hasBaselineLine(label: Point, hasBaseline: boolean): boolean {
  return hasBaseline && getLabelAnchor(label) !== "middle";
}

export function getRadarHeight(count: number, hasBaseline: boolean): number {
  const bottoms: number[] = Array.from({ length: count }, (_axis: unknown, index: number): number => {
    const label: Point = getRadarLabelPoint(index, count);
    return label.y + (hasBaselineLine(label, hasBaseline) ? RADAR_LINE_HEIGHT : 0);
  });
  return Math.min(MAX_HEIGHT, Math.max(...bottoms) + RADAR_LINE_HEIGHT + BOTTOM_PAD);
}

export function getScoreDrop(axis: RateRow): number {
  if (axis.now === null || axis.before === null) {
    return 0;
  }
  return Math.max(0, Math.round((axis.before - axis.now) * 100));
}
