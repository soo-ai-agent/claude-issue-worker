import type { RateRow } from "@/features/eval/types/rate-row";
import { type Point, radarPoint } from "@/features/eval/utils/chart";

export const RADAR_WIDTH: number = 320;
export const RADAR_CENTER: Point = { x: RADAR_WIDTH / 2, y: 128 };
export const RADAR_RADIUS: number = 84;
export const RADAR_LINE_HEIGHT: number = 16;
// 아래쪽 이름 두 줄이 끝나는 곳에서 이만큼 띄우고 그림을 끝낸다
const BOTTOM_PAD: number = 12;
const MAX_HEIGHT: number = 250;
const LABEL_GAP: number = 18;

/** 축 이름을 쓸 자리입니다. 위쪽 축의 이름은 두 줄이 꼭짓점에 겹치지 않게 한 줄만큼 올려요. */
export function radarLabelPointOf(index: number, count: number): Point {
  const end: Point = radarPoint(index, count, 1, RADAR_CENTER, RADAR_RADIUS + LABEL_GAP);
  return end.y < RADAR_CENTER.y - RADAR_RADIUS ? { x: end.x, y: end.y - RADAR_LINE_HEIGHT } : end;
}

/** 축 이름을 어느 쪽으로 맞출지입니다. 오른쪽 축은 왼쪽부터, 왼쪽 축은 오른쪽부터 써요. */
export function radarAnchorOf(label: Point): "start" | "middle" | "end" {
  if (Math.abs(label.x - RADAR_CENTER.x) < 1) {
    return "middle";
  }
  return label.x > RADAR_CENTER.x ? "start" : "end";
}

/** 옆으로 뻗는 이름은 기준 점수를 셋째 줄로 내립니다. 한 줄에 이으면 좁은 화면에서 카드 밖으로 나가요. */
export function hasBaselineLine(label: Point, hasBaseline: boolean): boolean {
  return hasBaseline && radarAnchorOf(label) !== "middle";
}

/** 가장 아래 이름까지 담는 그림 높이입니다. */
export function radarHeightOf(count: number, hasBaseline: boolean): number {
  const bottoms: number[] = Array.from({ length: count }, (_axis: unknown, index: number): number => {
    const label: Point = radarLabelPointOf(index, count);
    return label.y + (hasBaselineLine(label, hasBaseline) ? RADAR_LINE_HEIGHT : 0);
  });
  return Math.min(MAX_HEIGHT, Math.max(...bottoms) + RADAR_LINE_HEIGHT + BOTTOM_PAD);
}

/** 후보가 기준보다 떨어진 점수입니다. 떨어지지 않았거나 견줄 수 없으면 0 이에요. */
export function dropOf(axis: RateRow): number {
  if (axis.now === null || axis.before === null) {
    return 0;
  }
  return Math.max(0, Math.round((axis.before - axis.now) * 100));
}
