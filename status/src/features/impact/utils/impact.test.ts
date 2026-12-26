import { describe, expect, it } from "vitest";

import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImpactGroup } from "@/features/impact/types/impact-group";
import { groupByHop, impactOf, impactOfText } from "@/features/impact/utils/impact";

function json(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    version: 1, sha: "a".repeat(40), changed: 4, tracked: 2, total: 3, tests: 1,
    hops: [{ hop: 1, files: 2, tests: 0, total: 2 }, { hop: 2, files: 1, tests: 1, total: 3 }],
    files: [
      { path: "src/a.ts", hop: 1, test: false },
      { path: "src/a.test.ts", hop: 2, test: true },
      { path: "src/b.ts", hop: 1, test: false },
    ],
    coverage: "complete", reasons: [], unresolved: [], unresolvedCount: 0, ...over,
  };
}

describe("impact", () => {
  it("약속한 형식이면 읽는다", () => {
    expect(impactOf(json())?.total).toBe(3);
    expect(impactOf(json({ coverage: "partial", reasons: ["풀지 못한 import 1건"], unresolved: [{ from: "src/b.ts", spec: "@x/y" }], unresolvedCount: 1 }))?.coverage)
      .toBe(ImpactCoverage.PARTIAL);
    expect(impactOfText(JSON.stringify(json()))?.sha).toBe("a".repeat(40));
  });

  it("모르는 version 은 읽지 않는다", () => {
    expect(impactOf(json({ version: 2 }))).toBeNull();
    expect(impactOf(json({ version: "1" }))).toBeNull();
  });

  it("깨진 값은 읽지 않는다", () => {
    expect(impactOfText("{")).toBeNull();
    expect(impactOfText("null")).toBeNull();
    expect(impactOf([])).toBeNull();
    expect(impactOf(json({ sha: undefined }))).toBeNull();
    expect(impactOf(json({ coverage: "full" }))).toBeNull();
    expect(impactOf(json({ total: "85" }))).toBeNull();
    expect(impactOf(json({ total: -1 }))).toBeNull();
    expect(impactOf(json({ hops: {} }))).toBeNull();
    expect(impactOf(json({ hops: [{ hop: 1, files: 2 }] }))).toBeNull();
    expect(impactOf(json({ files: [{ path: 1, hop: 1, test: false }] }))).toBeNull();
    expect(impactOf(json({ files: [null] }))).toBeNull();
    expect(impactOf(json({ reasons: [1] }))).toBeNull();
    expect(impactOf(json({ unresolved: [{ from: "a" }] }))).toBeNull();
    expect(impactOf(json({ sha: "" }))).toBeNull();
    expect(impactOf(json({ sha: "abc1234" }))).toBeNull();
    expect(impactOf(json({ total: 1e21 }))).toBeNull();
  });

  it("칸 사이가 맞지 않으면 읽지 않는다", () => {
    const hop = (n: number): Record<string, number> => ({ hop: n, files: 1, tests: 0, total: n });
    // 단계 표에 없는 단계의 파일, 겹치는 단계, 전체 수보다 많은 파일
    expect(impactOf(json({ files: [{ path: "src/a.ts", hop: 9, test: false }] }))).toBeNull();
    expect(impactOf(json({ hops: [hop(1), hop(1), hop(2)] }))).toBeNull();
    expect(impactOf(json({ total: 0 }))).toBeNull();
    // 이유나 풀지 못한 import 가 있으면 partial 이어야 한다
    expect(impactOf(json({ reasons: ["숨은 이유"] }))).toBeNull();
    expect(impactOf(json({ coverage: "truncated", unresolved: [{ from: "a", spec: "b" }] }))).toBeNull();
    expect(impactOf(json({ coverage: "partial" }))).not.toBeNull();
  });

  it("엔진의 제한을 넘는 길이는 읽지 않는다", () => {
    const many = <T,>(count: number, item: (index: number) => T): T[] => Array.from({ length: count }, (_: unknown, index: number) => item(index));
    const file = (index: number): Record<string, unknown> => ({ path: `src/${index}.ts`, hop: 1, test: false });
    expect(impactOf(json({ total: 500, files: many(400, file) }))).not.toBeNull();
    expect(impactOf(json({ total: 500, files: many(401, file) }))).toBeNull();
    expect(impactOf(json({ coverage: "partial", unresolved: many(21, () => ({ from: "a", spec: "b" })) }))).toBeNull();
    expect(impactOf(json({ coverage: "partial", reasons: many(21, () => "이유") }))).toBeNull();
    expect(impactOf(json({ files: [], hops: many(101, (index: number) => ({ hop: index + 1, files: 1, tests: 0, total: index + 1 })) }))).toBeNull();
  });

  it("파일을 단계별로 묶고 파일이 없는 단계도 남긴다", () => {
    const groups: ImpactGroup[] = groupByHop(impactOf(json({ hops: [
      { hop: 1, files: 2, tests: 0, total: 2 }, { hop: 2, files: 1, tests: 1, total: 3 }, { hop: 3, files: 5, tests: 0, total: 8 },
    ] }))!);
    expect(groups.map((group: ImpactGroup) => group.files.map((file) => file.path)))
      .toEqual([["src/a.ts", "src/b.ts"], ["src/a.test.ts"], []]);
  });
});
