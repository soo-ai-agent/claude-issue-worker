import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImpactHop } from "@/features/impact/types/impact-hop";
import type { ImportGraph } from "@/features/impact/types/import-graph";
import type { RingDot } from "@/features/impact/types/ring-dot";
import type { RingLayout } from "@/features/impact/types/ring-layout";
import type { RingLine } from "@/features/impact/types/ring-line";
import type { Spread } from "@/features/impact/types/spread";
import type { SpreadFile } from "@/features/impact/types/spread-file";

type Json = Record<string, unknown>;

// 엔진(shared/impact.js)의 한도: 파일 20000개(GRAPH_MAX_FILES), 이름 200자(UNSAFE)
const MAX_FILES: number = 20000;
const MAX_PATH_LENGTH: number = 200;
const SHA: RegExp = /^[0-9a-f]{40}$/;
// 엔진의 CODE, CONFIG 와 같은 무늬
const CODE: RegExp = /\.[cm]?[jt]sx?$/;
// 엔진이 「문서」로 세는 파일. 코드로 이어지지 않는다고 보고 「빠졌을 수 있음」으로 낮추지 않는다
const DOC: RegExp = /\.(md|txt)$/i;
const CONFIG: RegExp = /(^|\/)(tsconfig[^/]*\.json|jsconfig\.json|package\.json)$/;

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

// 0 이상 size 미만의 번호가 겹치지 않고 든 목록인지
function isIndexList(value: unknown, size: number): value is number[] {
  return Array.isArray(value) && value.length <= size && new Set(value).size === value.length
    && value.every((item: unknown): boolean => isCount(item) && item < size);
}

/**
 * graph.json 을 읽은 값이 약속한 형식인지 확인합니다. 모르는 version 이나 깨진 값은 null 이에요.
 * 기록 브랜치의 파일이라 형식을 믿지 않아요. 번호가 파일 목록 밖을 가리키면 버려요.
 */
export function importGraphOf(value: unknown): ImportGraph | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  const json: Json = value as Json;
  if (json.version !== 1 || typeof json.sha !== "string" || !SHA.test(json.sha) || !isCount(json.scanned)) {
    return null;
  }
  const empty = { tests: new Set<number>(), ambient: new Set<number>(), unresolved: new Map<number, number>(), hidden: 0, brokenConfigs: 0, unparsed: 0 };
  if (json.tooLarge === true) {
    return { sha: json.sha, tooLarge: true, files: [], importers: [], ...empty, scanned: json.scanned };
  }
  const files: unknown = json.files;
  if (!Array.isArray(files) || files.length > MAX_FILES || new Set(files).size !== files.length
    || !files.every((file: unknown): boolean => typeof file === "string" && file !== "" && file.length <= MAX_PATH_LENGTH)) {
    return null;
  }
  const size: number = files.length;
  const importers: unknown = json.importers;
  if (!Array.isArray(importers) || importers.length !== size || !importers.every((list: unknown) => isIndexList(list, size))) {
    return null;
  }
  const unresolved: unknown = json.unresolved;
  if (!isIndexList(json.tests, size) || !isIndexList(json.ambient, size) || !Array.isArray(unresolved) || unresolved.length > size
    || !unresolved.every((pair: unknown): boolean => Array.isArray(pair) && pair.length === 2 && isCount(pair[0]) && pair[0] < size && isCount(pair[1]))
    || ![json.hidden, json.brokenConfigs, json.unparsed].every(isCount)) {
    return null;
  }
  return {
    sha: json.sha,
    tooLarge: false,
    files: files as string[],
    importers: importers as number[][],
    tests: new Set(json.tests),
    ambient: new Set(json.ambient),
    unresolved: new Map(unresolved as [number, number][]),
    hidden: json.hidden as number,
    brokenConfigs: json.brokenConfigs as number,
    unparsed: json.unparsed as number,
    scanned: json.scanned,
  };
}

/** graph.json 의 글을 읽습니다. JSON 이 아니면 null 이에요. */
export function importGraphOfText(text: string): ImportGraph | null {
  try {
    return importGraphOf(JSON.parse(text));
  } catch {
    return null;
  }
}

/**
 * 고른 파일을 가져다 쓰는 파일을 거꾸로 따라가(너비 우선) 단계별로 모읍니다. 엔진(shared/impact.js 의 impact)과 같은 순서예요:
 * 한 단계 안에서는 경로순이고, 「빠졌을 수 있음」의 이유도 같은 것을 봐요.
 *
 * @param graph - 저장소 전체 표.
 * @param paths - 출발 파일(고치는 파일)들.
 */
export function spreadFrom(graph: ImportGraph, paths: readonly string[]): Spread {
  const indexOf: Map<string, number> = new Map(graph.files.map((file: string, index: number): [string, number] => [file, index]));
  const inputs: string[] = [...new Set(paths)];
  const starts: string[] = inputs.filter((path: string): boolean => indexOf.has(path));
  const unknown: string[] = inputs.filter((path: string): boolean => !indexOf.has(path));
  const docs: string[] = unknown.filter((path: string): boolean => DOC.test(path));
  const seen: Set<number> = new Set(starts.map((path: string): number => indexOf.get(path) as number));
  const files: SpreadFile[] = [];
  const hops: ImpactHop[] = [];
  let front: number[] = [...seen];
  let total: number = 0;
  for (let hop: number = 1; front.length > 0; hop += 1) {
    const next: Map<number, number> = new Map();
    for (const file of front) {
      for (const importer of graph.importers[file]) {
        if (!seen.has(importer)) {
          seen.add(importer);
          next.set(importer, file);
        }
      }
    }
    // 번호는 엔진이 경로순으로 매겼다
    front = [...next.keys()].sort((left: number, right: number): number => left - right);
    if (front.length === 0) {
      break;
    }
    const tests: number = front.filter((file: number): boolean => graph.tests.has(file)).length;
    total += front.length;
    hops.push({ hop: hop, files: front.length, tests: tests, total: total });
    files.push(...front.map((file: number): SpreadFile => (
      { path: graph.files[file], hop: hop, test: graph.tests.has(file), via: graph.files[next.get(file) as number] }
    )));
  }

  const reasons: string[] = [];
  const count = (isMatch: (path: string) => boolean): number => starts.filter(isMatch).length;
  // 표에 없는 까닭은 파일마다 다르다. JS/TS 파일이면 표가 놓친 것이고(표를 만든 뒤에 생겼거나 이름 때문에 싣지 못함), 문서는 엔진처럼 따지지 않는다
  const missed: number = unknown.filter((path: string): boolean => CODE.test(path)).length;
  const other: number = unknown.length - docs.length - missed;
  if (missed > 0) {
    reasons.push(`파일 ${missed}개는 표에 없어 알 수 없어요. 표를 만든 뒤에 생겼거나 표에 싣지 못한 파일이에요.`);
  }
  if (other > 0) {
    reasons.push(`파일 ${other}개는 표에 없어 알 수 없어요. JS/TS 파일이 아니고, import 로 가져다 쓰는 파일도 찾지 못했어요.`);
  }
  const foreign: number = count((path: string): boolean => !CODE.test(path));
  if (foreign > 0) {
    reasons.push(`JS/TS 가 아닌 파일 ${foreign}개는 import 로 이어진 곳만 따라갔어요.`);
  }
  const ambient: number = count((path: string): boolean => graph.ambient.has(indexOf.get(path) as number));
  if (ambient > 0) {
    reasons.push(`파일 ${ambient}개는 전역 선언이라 import 하지 않아도 쓰일 수 있어요.`);
  }
  if (inputs.some((path: string): boolean => CONFIG.test(path))) {
    reasons.push("import 를 푸는 설정 파일(tsconfig, jsconfig, package.json)이라 어디까지 닿는지 알 수 없어요.");
  }
  if (graph.brokenConfigs > 0) {
    reasons.push(`tsconfig ${graph.brokenConfigs}개를 온전히 읽지 못했어요.`);
  }
  if (graph.unparsed > 0) {
    reasons.push(`.vue .svelte .astro .mdx 파일 ${graph.unparsed}개는 안의 import 를 읽지 못해요.`);
  }
  // 영향 범위 안 파일의 못 푼 import 는 세지 않는다. 그 파일은 이미 목록에 있어 빠질 것이 없다
  let unresolved: number = 0;
  for (const [file, misses] of graph.unresolved) {
    unresolved += seen.has(file) ? 0 : misses;
  }
  if (unresolved > 0) {
    reasons.push(`어디를 가리키는지 풀지 못한 import 가 ${unresolved}건 있어요.`);
  }
  if (graph.hidden > 0) {
    reasons.push(`이름에 특수한 글자가 들었거나 너무 긴 파일 ${graph.hidden}개는 표에 싣지 않았어요.`);
  }
  return {
    starts: starts,
    unknown: unknown,
    docs: docs,
    files: files,
    hops: hops,
    total: total,
    tests: files.filter((file: SpreadFile): boolean => file.test).length,
    coverage: reasons.length > 0 ? ImpactCoverage.PARTIAL : ImpactCoverage.COMPLETE,
    reasons: reasons,
  };
}

// 단계 사이의 간격과, 한 원 위에서 점과 점 사이에 둘 가장 좁은 거리
const RING_STEP: number = 70;
const DOT_SPACING: number = 16;
const PADDING: number = 40;

/**
 * 원 위의 점들을 저마다 바라는 각도 가까이에 놓되, 서로 gap 보다 가깝지 않게 벌립니다. 한 바퀴(2π)를 넘지 않게 해요.
 *
 * @param wanted - 바라는 각도. 작은 것부터.
 * @param gap - 이웃한 점 사이에 둘 가장 좁은 각도. wanted.length * gap 이 2π 이하여야 해요.
 */
export function spreadAngles(wanted: readonly number[], gap: number): number[] {
  const angles: number[] = [...wanted];
  for (let index: number = 1; index < angles.length; index += 1) {
    angles[index] = Math.max(angles[index], angles[index - 1] + gap);
  }
  // 뒤로 밀린 끝이 한 바퀴를 돌아 처음 점과 겹치면 끝에서부터 되당긴다
  const last: number = angles.length - 1;
  if (last > 0) {
    angles[last] = Math.min(angles[last], angles[0] + 2 * Math.PI - gap);
    for (let index: number = last - 1; index >= 0; index -= 1) {
      angles[index] = Math.min(angles[index], angles[index + 1] - gap);
    }
  }
  return angles;
}

/**
 * 출발 파일을 가운데에, 영향 받는 파일을 단계마다 한 겹씩 둥글게 놓습니다. 물리 계산 없이 각도만 정해요.
 * 1단계는 원에 고르게 나누고, 그 바깥은 「거쳐 온 파일」의 각도 가까이에 놓아 선이 원 안쪽을 가로질러 엉키지 않게 해요.
 *
 * @param spread - 영향 범위.
 * @param maxDots - 그릴 영향 파일의 한도. 가까운 단계부터 채우고 넘는 것은 omitted 로 세요.
 */
export function layoutRings(spread: Spread, maxDots: number): RingLayout {
  const drawn: readonly SpreadFile[] = spread.files.slice(0, maxDots);
  const dots: RingDot[] = [];
  const angleOf: Map<string, number> = new Map();
  const rings: { hop: number; radius: number }[] = [];
  // 한 겹에 점을 놓는다. 점이 많으면 서로 닿지 않게 원을 키운다
  function place(paths: readonly { path: string; test: boolean; via?: string }[], hop: number, least: number): number {
    const radius: number = paths.length === 1 && hop === 0 ? 0 : Math.max(least, (paths.length * DOT_SPACING) / (2 * Math.PI));
    // 위(12시)에서 시작한다. 반 칸 밀어 단계 이름표(12시)와 겹치지 않게 한다
    const even: number[] = paths.map((_, index: number): number => (2 * Math.PI * (index + 0.5)) / paths.length - Math.PI / 2);
    const gap: number = DOT_SPACING / radius;
    // 같은 파일을 거친 것끼리는 그 파일의 각도를 가운데에 두고 양옆으로 벌린다
    const wanted: number[] = paths.map((file, index: number): number => {
      const siblings: number[] = paths.flatMap((other, at: number): number[] => (other.via === file.via ? [at] : []));
      return (angleOf.get(file.via ?? "") ?? 0) + (index - (siblings[0] + siblings[siblings.length - 1]) / 2) * gap;
    });
    const angles: number[] = hop < 2 ? even : spreadAngles(wanted, gap);
    paths.forEach((file: { path: string; test: boolean }, index: number): void => {
      angleOf.set(file.path, angles[index]);
      dots.push({ path: file.path, hop: hop, test: file.test, x: radius * Math.cos(angles[index]), y: radius * Math.sin(angles[index]) });
    });
    return radius;
  }
  let radius: number = place(spread.starts.map((path: string) => ({ path: path, test: false })), 0, 48);
  for (const hop of spread.hops) {
    // 거쳐 온 파일의 각도순. 같은 파일을 거친 것끼리 모인다
    const ring: SpreadFile[] = drawn.filter((file: SpreadFile): boolean => file.hop === hop.hop)
      .sort((left: SpreadFile, right: SpreadFile): number => (angleOf.get(left.via) ?? 0) - (angleOf.get(right.via) ?? 0));
    if (ring.length === 0) {
      break;
    }
    radius = place(ring, hop.hop, radius + RING_STEP);
    rings.push({ hop: hop.hop, radius: radius });
  }
  const at: Map<string, RingDot> = new Map(dots.map((dot: RingDot): [string, RingDot] => [dot.path, dot]));
  const lines: RingLine[] = drawn.flatMap((file: SpreadFile): RingLine[] => {
    const from: RingDot | undefined = at.get(file.via);
    const to: RingDot | undefined = at.get(file.path);
    return from === undefined || to === undefined ? [] : [{ from: file.via, to: file.path, x1: from.x, y1: from.y, x2: to.x, y2: to.y }];
  });
  // 한도에 걸려 처음으로 빠진 파일의 단계. 그 단계가 일부만 그려졌는지도 알린다
  const firstOmitted: SpreadFile | undefined = spread.files[drawn.length];
  return {
    dots: dots,
    lines: lines,
    rings: rings,
    half: radius + PADDING,
    omitted: spread.files.length - drawn.length,
    omittedFrom: firstOmitted === undefined ? null : { hop: firstOmitted.hop, isPartial: drawn.some((file: SpreadFile): boolean => file.hop === firstOmitted.hop) },
  };
}
