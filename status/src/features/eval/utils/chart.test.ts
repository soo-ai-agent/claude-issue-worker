import { expect, test } from "vitest";

import type { TrendValue } from "@/features/eval/types";
import { type LinePoint, RATIO_RANGE, getValueRange, makeLinePoints, makeLinePath, getRadarPoint, makeRadarPolygon, spreadLabels } from "./chart";

test("추이의 점을 고르게 놓고 빈 값에서 선을 끊는다", (): void => {
  const values: TrendValue[] = [
    { index: 0, value: 0 },
    { index: 1, value: 1 },
    { index: 3, value: 0.5 },
  ];
  const points: LinePoint[] = makeLinePoints({ columnCount: 4, values }, RATIO_RANGE, { width: 100, height: 50, inset: 0 });
  expect(points.map(({ x, y, isLastColumn }: LinePoint): (number | boolean)[] => [x, y, isLastColumn])).toEqual([
    [0, 50, false],
    [33.333333333333336, 0, false],
    [100, 25, true],
  ]);
  expect(makeLinePath(points)).toBe("M0 50 L33.33 0 M100 25");
  expect(getValueRange([{ index: 0, value: 3 }])).toEqual({ min: 2, max: 4 });
});

test("방사형 차트의 첫 축은 위쪽이고 시계 방향으로 돈다", (): void => {
  const center = { x: 50, y: 50 };
  expect(getRadarPoint(0, 4, 1, center, 40)).toEqual({ x: 50, y: 10 });
  expect(getRadarPoint(1, 4, 0.5, center, 40)).toEqual({ x: 70, y: 50 });
  expect(makeRadarPolygon([1, 0, 1, 0], center, 40)).toBe("50,10 50,50 50,90 50,50");
});

test("선 끝 이름은 겹치지 않게 아래로 벌린다", (): void => {
  expect(spreadLabels([10, 10, 50, 12], 14)).toEqual([10, 24, 52, 38]);
});
