import { expect, test } from "vitest";

import { layoutGraph } from "./graph-layout";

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

test("이은 노드는 잇지 않은 노드보다 가깝고, 같은 입력은 같은 자리를 낸다", () => {
  const points = layoutGraph(IDS, EDGES);
  for (const point of points.values()) {
    expect(Number.isFinite(point.x) && Number.isFinite(point.y)).toBe(true);
  }
  expect(distance(points, "a", "b")).toBeLessThan(distance(points, "a", "d"));
  expect(distance(points, "d", "e")).toBeLessThan(distance(points, "d", "f"));
  expect(layoutGraph(IDS, EDGES)).toEqual(points);
});
