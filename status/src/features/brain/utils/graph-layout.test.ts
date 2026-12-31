import type { Point } from "@/types/shared";
import { expect, test } from "vitest";

import { pickFreeLabels, guessTextWidth } from "./graph-labels";
import { makeGraphLayout } from "./graph-layout";

const IDS: string[] = ["a", "b", "c", "d", "e", "f"];
const EDGES = [
  { source: "a", target: "b" },
  { source: "b", target: "c" },
  { source: "c", target: "a" },
  { source: "d", target: "e" },
];

function distance(points: Map<string, { x: number; y: number }>, left: string, right: string): number {
  const one = points.get(left)!;
  const two = points.get(right)!;
  return Math.hypot(one.x - two.x, one.y - two.y);
}

test("이은 노드는 잇지 않은 노드보다 가깝고, 같은 입력은 같은 자리를 낸다", (): void => {
  const points: Map<string, Point> = makeGraphLayout(IDS, EDGES);
  for (const point of points.values()) {
    expect(Number.isFinite(point.x) && Number.isFinite(point.y)).toBe(true);
  }
  expect(distance(points, "a", "b")).toBeLessThan(distance(points, "a", "d"));
  expect(distance(points, "d", "e")).toBeLessThan(distance(points, "d", "f"));
  expect(makeGraphLayout(IDS, EDGES)).toEqual(points);
});

test("한글은 글자 크기만큼, 영문과 숫자는 그 0.6배로 너비를 어림한다", (): void => {
  expect(guessTextWidth("노트", 10)).toBe(20);
  expect(guessTextWidth("ab1", 10)).toBeCloseTo(18);
});

test("먼저 놓은 이름표와 겹치는 이름표는 빼고, 옆이나 아래로 비킨 것은 남긴다", (): void => {
  const picked: Set<string> = pickFreeLabels([
    { id: "first", centerX: 100, top: 100, width: 60, height: 14 },
    { id: "overlaps", centerX: 130, top: 108, width: 60, height: 14 },
    { id: "beside", centerX: 160, top: 100, width: 60, height: 14 },
    { id: "below", centerX: 100, top: 114, width: 60, height: 14 },
  ]);
  expect([...picked]).toEqual(["first", "beside", "below"]);
});
