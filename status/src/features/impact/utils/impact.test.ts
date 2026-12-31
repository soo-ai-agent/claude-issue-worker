import { describe, expect, it } from "vitest";

import { groupByHop, parseImpact } from "@/features/impact/utils/impact";
import type { Impact } from "@/features/impact/types/impact";
import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImpactFile } from "@/features/impact/types/impact-file";
import type { ImpactGroup } from "@/features/impact/types/impact-group";

function json(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    version: 1,
    sha: "a".repeat(40),
    changed: 4,
    tracked: 2,
    total: 3,
    tests: 1,
    hops: [
      { hop: 1, files: 2, tests: 0, total: 2 },
      { hop: 2, files: 1, tests: 1, total: 3 },
    ],
    files: [
      { path: "src/a.ts", hop: 1, test: false },
      { path: "src/a.test.ts", hop: 2, test: true },
      { path: "src/b.ts", hop: 1, test: false },
    ],
    coverage: "complete",
    reasons: [],
    unresolved: [],
    unresolvedCount: 0,
    ...over,
  };
}

const readImpact = (value: unknown): Impact | null => parseImpact(JSON.stringify(value));

describe("impact", (): void => {
  it("약속한 형식이면 읽는다", (): void => {
    expect(readImpact(json())?.total).toBe(3);
    expect(
      readImpact(
        json({
          coverage: "partial",
          reasons: ["풀지 못한 import 1건"],
          unresolved: [{ from: "src/b.ts", spec: "@x/y" }],
          unresolvedCount: 1,
        }),
      )?.coverage,
    ).toBe(ImpactCoverage.PARTIAL);
    expect(parseImpact(JSON.stringify(json()))?.sha).toBe("a".repeat(40));
  });

  it("모르는 version 은 읽지 않는다", (): void => {
    expect(readImpact(json({ version: 2 }))).toBeNull();
    expect(readImpact(json({ version: "1" }))).toBeNull();
  });

  it("깨진 값은 읽지 않는다", (): void => {
    expect(parseImpact("{")).toBeNull();
    expect(parseImpact("null")).toBeNull();
    expect(readImpact([])).toBeNull();
    expect(readImpact(json({ sha: undefined }))).toBeNull();
    expect(readImpact(json({ coverage: "full" }))).toBeNull();
    expect(readImpact(json({ total: "85" }))).toBeNull();
    expect(readImpact(json({ total: -1 }))).toBeNull();
    expect(readImpact(json({ hops: {} }))).toBeNull();
    expect(readImpact(json({ hops: [{ hop: 1, files: 2 }] }))).toBeNull();
    expect(readImpact(json({ files: [{ path: 1, hop: 1, test: false }] }))).toBeNull();
    expect(readImpact(json({ files: [null] }))).toBeNull();
    expect(readImpact(json({ reasons: [1] }))).toBeNull();
    expect(readImpact(json({ unresolved: [{ from: "a" }] }))).toBeNull();
    expect(readImpact(json({ sha: "" }))).toBeNull();
    expect(readImpact(json({ sha: "abc1234" }))).toBeNull();
    expect(readImpact(json({ total: 1e21 }))).toBeNull();
  });

  it("칸 사이가 맞지 않으면 읽지 않는다", (): void => {
    const hop = (n: number): Record<string, number> => ({ hop: n, files: 1, tests: 0, total: n });
    expect(readImpact(json({ files: [{ path: "src/a.ts", hop: 9, test: false }] }))).toBeNull();
    expect(readImpact(json({ hops: [hop(1), hop(1), hop(2)] }))).toBeNull();
    expect(readImpact(json({ total: 0 }))).toBeNull();
    expect(readImpact(json({ reasons: ["숨은 이유"] }))).toBeNull();
    expect(readImpact(json({ coverage: "truncated", unresolved: [{ from: "a", spec: "b" }] }))).toBeNull();
    expect(readImpact(json({ coverage: "partial" }))).not.toBeNull();
  });

  it("엔진의 제한을 넘는 길이는 읽지 않는다", (): void => {
    const many = <T>(count: number, item: (index: number) => T): T[] => Array.from({ length: count }, (_: unknown, index: number): T => item(index));
    const file = (index: number): Record<string, unknown> => ({
      path: `src/${index}.ts`,
      hop: 1,
      test: false,
    });
    expect(readImpact(json({ total: 500, files: many(400, file) }))).not.toBeNull();
    expect(readImpact(json({ total: 500, files: many(401, file) }))).toBeNull();
    expect(readImpact(json({ coverage: "partial", unresolved: many(21, () => ({ from: "a", spec: "b" })) }))).toBeNull();
    expect(readImpact(json({ coverage: "partial", reasons: many(21, (): string => "이유") }))).toBeNull();
    expect(
      readImpact(
        json({
          files: [],
          hops: many(101, (index: number) => ({ hop: index + 1, files: 1, tests: 0, total: index + 1 })),
        }),
      ),
    ).toBeNull();
  });

  it("파일을 단계별로 묶고 파일이 없는 단계도 남긴다", (): void => {
    const groups: ImpactGroup[] = groupByHop(
      readImpact(
        json({
          hops: [
            { hop: 1, files: 2, tests: 0, total: 2 },
            { hop: 2, files: 1, tests: 1, total: 3 },
            { hop: 3, files: 5, tests: 0, total: 8 },
          ],
        }),
      )!,
    );
    expect(groups.map((group: ImpactGroup): string[] => group.files.map((file: ImpactFile): string => file.path))).toEqual([["src/a.ts", "src/b.ts"], ["src/a.test.ts"], []]);
  });
});
