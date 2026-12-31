import { describe, expect, it } from "vitest";

import { parseImportGraph } from "@/features/impact/utils/import-graph";
import { makeRingLayout, moveAnglesApart } from "@/features/impact/utils/ring-layout";
import { makeSpread } from "@/features/impact/utils/spread";
import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImportGraph } from "@/features/impact/types/import-graph";
import type { RingDot } from "@/features/impact/types/ring-dot";
import type { RingLayout } from "@/features/impact/types/ring-layout";
import type { RingLine } from "@/features/impact/types/ring-line";
import type { Spread } from "@/features/impact/types/spread";
import type { SpreadFile } from "@/features/impact/types/spread-file";

const SHA: string = "a".repeat(40);

function json(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    version: 1,
    sha: SHA,
    files: ["a.ts", "b.test.ts", "b.ts", "c.ts", "style.css"],
    importers: [[2, 3], [], [1], [], [3]],
    tests: [1],
    ambient: [],
    unresolved: [],
    hidden: 0,
    brokenConfigs: 0,
    unparsed: 0,
    scanned: 4,
    edges: 4,
    tsVersion: "5.9.3",
    ...over,
  };
}
const readImportGraph = (value: unknown): ImportGraph | null => parseImportGraph(JSON.stringify(value));
const graph = (over: Record<string, unknown> = {}): ImportGraph => readImportGraph(json(over)) as ImportGraph;

describe("readImportGraph", (): void => {
  it("엔진이 낸 표를 읽는다", (): void => {
    expect(graph().files).toHaveLength(5);
    expect(graph().tests.has(1)).toBe(true);
    expect(parseImportGraph(JSON.stringify(json()))?.sha).toBe(SHA);
  });

  it("너무 큰 저장소는 표 없이 그 사실만 읽는다", (): void => {
    expect(readImportGraph({ version: 1, sha: SHA, tooLarge: true, scanned: 30000, edges: 1 })).toMatchObject({ tooLarge: true, files: [], scanned: 30000 });
  });

  it("형식이 다르거나 번호가 파일 목록 밖을 가리키면 버린다", (): void => {
    const broken: Record<string, unknown>[] = [
      json({ version: 2 }),
      json({ sha: "abc" }),
      json({ files: ["a.ts", "a.ts", "b", "c", "d"] }),
      json({ files: ["a.ts"] }),
      json({ importers: [[9], [], [], [], []] }),
      json({ importers: [[-1], [], [], [], []] }),
      json({ importers: [[1.5], [], [], [], []] }),
      json({ importers: [[1, 1], [], [], [], []] }),
      json({ tests: [5] }),
      json({ ambient: "x" }),
      json({ unresolved: [[1]] }),
      json({ unresolved: [[7, 1]] }),
      json({ hidden: -1 }),
      json({ files: ["x".repeat(201), "b", "c", "d", "e"] }),
      json({ scanned: "4" }),
    ];
    for (const value of broken) {
      expect(readImportGraph(value)).toBeNull();
    }
    expect(readImportGraph(null)).toBeNull();
    expect(readImportGraph([])).toBeNull();
    expect(parseImportGraph("{")).toBeNull();
  });
});

describe("makeSpread", (): void => {
  it("가져다 쓰는 파일을 거꾸로 따라가 단계별로 세고, 거쳐 온 파일을 남긴다", (): void => {
    const spread: Spread = makeSpread(graph(), ["a.ts"]);
    expect(spread.files).toEqual([
      { path: "b.ts", hop: 1, test: false, via: "a.ts" },
      { path: "c.ts", hop: 1, test: false, via: "a.ts" },
      { path: "b.test.ts", hop: 2, test: true, via: "b.ts" },
    ]);
    expect(spread.hops).toEqual([
      { hop: 1, files: 2, tests: 0, total: 2 },
      { hop: 2, files: 1, tests: 1, total: 3 },
    ]);
    expect([spread.total, spread.tests, spread.coverage, spread.reasons]).toEqual([3, 1, ImpactCoverage.COMPLETE, []]);
  });

  it("여러 파일을 합치면 겹치는 파일은 한 번만, 가까운 단계로 센다", (): void => {
    const spread: Spread = makeSpread(graph(), ["a.ts", "b.ts", "a.ts"]);
    expect(spread.starts).toEqual(["a.ts", "b.ts"]);
    expect(spread.files.map((file: SpreadFile): string => `${file.hop} ${file.path}`)).toEqual(["1 b.test.ts", "1 c.ts"]);
  });

  it("서로 import 하는 파일이 있어도 끝난다", (): void => {
    const loop: ImportGraph = graph({ files: ["a.ts", "b.ts"], importers: [[1], [0]], tests: [] });
    expect(makeSpread(loop, ["a.ts"]).files).toEqual([{ path: "b.ts", hop: 1, test: false, via: "a.ts" }]);
  });

  it("아무도 가져다 쓰지 않는 파일은 영향 0개로 다 찾았다고 답한다", (): void => {
    expect(makeSpread(graph(), ["c.ts"])).toMatchObject({
      total: 0,
      hops: [],
      coverage: ImpactCoverage.COMPLETE,
    });
  });

  it("표에 없는 파일은 알 수 없음으로 두고 빠졌을 수 있다고 답한다", (): void => {
    const spread: Spread = makeSpread(graph(), ["logo.png", "a.ts"]);
    expect(spread.unknown).toEqual(["logo.png"]);
    expect(spread.total).toBe(3);
    expect(spread.coverage).toBe(ImpactCoverage.PARTIAL);
    expect(spread.reasons).toEqual(["파일 1개는 표에 없어 알 수 없어요. JS/TS 파일이 아니고, import 로 가져다 쓰는 파일도 찾지 못했어요."]);
  });

  it("표에 없는 JS/TS 파일은 표가 놓친 파일이라고 따로 알린다", (): void => {
    const spread: Spread = makeSpread(graph(), ["src/new-file.js"]);
    expect(spread.coverage).toBe(ImpactCoverage.PARTIAL);
    expect(spread.reasons).toEqual(["파일 1개는 표에 없어 알 수 없어요. 표를 만든 뒤에 생겼거나 표에 싣지 못한 파일이에요."]);
  });

  it("문서(.md, .txt)는 엔진처럼 따지지 않고 다 찾았다는 답을 낮추지 않는다", (): void => {
    const mixed: Spread = makeSpread(graph(), ["a.ts", "README.md", "notes.TXT"]);
    expect(mixed).toMatchObject({
      total: 3,
      coverage: ImpactCoverage.COMPLETE,
      reasons: [],
      docs: ["README.md", "notes.TXT"],
    });
    expect(makeSpread(graph(), ["README.md"])).toMatchObject({
      starts: [],
      unknown: ["README.md"],
      docs: ["README.md"],
      coverage: ImpactCoverage.COMPLETE,
    });
  });

  it("빠졌을 수 있는 이유를 엔진과 같은 기준으로 든다", (): void => {
    expect(makeSpread(graph(), ["style.css"]).reasons).toEqual(["JS/TS 가 아닌 파일 1개는 import 로 이어진 곳만 따라갔어요."]);
    expect(makeSpread(graph({ ambient: [0] }), ["a.ts"]).reasons[0]).toContain("전역 선언");
    expect(makeSpread(graph(), ["package.json"]).reasons.join()).toContain("설정 파일");
    expect(makeSpread(graph({ brokenConfigs: 1, unparsed: 2, hidden: 3 }), ["c.ts"]).reasons).toHaveLength(3);
    const misses: ImportGraph = graph({
      unresolved: [
        [1, 2],
        [3, 1],
      ],
    });
    expect(makeSpread(misses, ["a.ts"]).reasons).toEqual([]);
    expect(makeSpread(misses, ["style.css"]).reasons.join()).toContain("풀지 못한 import 가 2건");
  });
});

describe("makeRingLayout", (): void => {
  const distance = (dot: RingDot): number => Math.round(Math.hypot(dot.x, dot.y));

  it("출발 파일을 가운데, 단계마다 바깥 원에 놓고 거쳐 온 파일과 선으로 잇는다", (): void => {
    const layout: RingLayout = makeRingLayout(makeSpread(graph(), ["a.ts"]), 100);
    expect(layout.dots.map((dot: RingDot): (string | number)[] => [dot.path, dot.hop, distance(dot)])).toEqual([
      ["a.ts", 0, 0],
      ["b.ts", 1, 70],
      ["c.ts", 1, 70],
      ["b.test.ts", 2, 140],
    ]);
    expect(layout.lines.map((line: RingLine): string => `${line.from}>${line.to}`)).toEqual(["a.ts>b.ts", "a.ts>c.ts", "b.ts>b.test.ts"]);
    expect(layout.rings).toEqual([
      { hop: 1, radius: 70 },
      { hop: 2, radius: 140 },
    ]);
    expect([layout.halfSize, layout.omittedCount, layout.firstOmittedHop]).toEqual([180, 0, null]);
  });

  it("출발 파일이 여럿이면 가운데 작은 원에 둘러 놓는다", (): void => {
    const layout: RingLayout = makeRingLayout(makeSpread(graph(), ["a.ts", "style.css"]), 100);
    expect(layout.dots.filter((dot: RingDot): boolean => dot.hop === 0).map(distance)).toEqual([48, 48]);
  });

  it("한도를 넘는 점은 가까운 단계부터 그리고 남은 수를 센다", (): void => {
    const layout: RingLayout = makeRingLayout(makeSpread(graph(), ["a.ts"]), 2);
    expect(layout.dots.map((dot: RingDot): string => dot.path)).toEqual(["a.ts", "b.ts", "c.ts"]);
    expect([layout.omittedCount, layout.rings.length, layout.lines.length]).toEqual([1, 1, 2]);
    expect(layout.firstOmittedHop).toEqual({ hop: 2, isPartial: false });
    expect(makeRingLayout(makeSpread(graph(), ["a.ts"]), 1).firstOmittedHop).toEqual({
      hop: 1,
      isPartial: true,
    });
  });

  it("2단계부터는 거쳐 온 파일의 각도 가까이에 놓아 선이 원을 가로지르지 않게 한다", (): void => {
    const names: string[] = ["a.ts", ...Array.from({ length: 8 }, (_: unknown, index: number): string => `p${index}.ts`), "x.ts", "y.ts", "z.ts"];
    const importersByName: Record<string, number[]> = {
      "a.ts": [1, 2, 3, 4, 5, 6, 7, 8],
      "p5.ts": [9, 10, 11],
    };
    const fan: ImportGraph = graph({
      files: names,
      importers: names.map((name: string): number[] => importersByName[name] ?? []),
      tests: [],
    });
    const layout: RingLayout = makeRingLayout(makeSpread(fan, ["a.ts"]), 100);
    const angle = (path: string): number => {
      const dot: RingDot = layout.dots.find((item: RingDot): boolean => item.path === path) as RingDot;
      return Math.atan2(dot.y, dot.x);
    };
    expect(angle("y.ts")).toBeCloseTo(angle("p5.ts"), 5);
    for (const child of ["x.ts", "z.ts"]) {
      expect(Math.abs(angle(child) - angle("p5.ts"))).toBeLessThan(0.2);
    }
  });
});

describe("moveAnglesApart", (): void => {
  it("바라는 각도가 겹치면 gap 만큼 벌리고, 떨어져 있으면 그대로 둔다", (): void => {
    expect(moveAnglesApart([0, 0, 0], 0.1).map((angle: number): number => Number(angle.toFixed(2)))).toEqual([0, 0.1, 0.2]);
    expect(moveAnglesApart([0, 1, 3], 0.1)).toEqual([0, 1, 3]);
    expect(moveAnglesApart([], 0.1)).toEqual([]);
  });

  it("끝이 한 바퀴를 넘어 처음과 겹치면 되당겨 모두 gap 이상 떨어뜨린다", (): void => {
    const gap: number = (2 * Math.PI) / 10;
    const angles: number[] = moveAnglesApart([...Array.from({ length: 9 }, (): number => 0), 6.2], gap);
    angles.slice(1).forEach((angle: number, index: number): void => expect(angle - angles[index]).toBeGreaterThanOrEqual(gap - 1e-9));
    expect(angles[9] - angles[0]).toBeLessThanOrEqual(2 * Math.PI - gap + 1e-9);
  });

  it("점이 수천 개여도 한 원 위에서 서로 닿지 않을 만큼 원을 키운다", (): void => {
    const size: number = 3000;
    const wide: ImportGraph = graph({
      files: Array.from({ length: size }, (_: unknown, index: number): string => `f${String(index).padStart(4, "0")}.ts`),
      importers: [Array.from({ length: size - 1 }, (_: unknown, index: number): number => index + 1), ...Array.from({ length: size - 1 }, (): never[] => [])],
      tests: [],
    });
    const spread: Spread = makeSpread(wide, ["f0000.ts"]);
    expect(spread.total).toBe(size - 1);
    const layout: RingLayout = makeRingLayout(spread, 200);
    expect([layout.dots.length, layout.omittedCount]).toEqual([201, size - 1 - 200]);
    const [first, second] = layout.dots.slice(1);
    expect(Math.hypot(first.x - second.x, first.y - second.y)).toBeGreaterThanOrEqual(15.9);
  });
});
