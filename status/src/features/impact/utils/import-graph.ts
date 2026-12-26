import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImpactHop } from "@/features/impact/types/impact-hop";
import type { ImportGraph } from "@/features/impact/types/import-graph";
import type { RingDot } from "@/features/impact/types/ring-dot";
import type { RingLayout } from "@/features/impact/types/ring-layout";
import type { RingLine } from "@/features/impact/types/ring-line";
import type { Spread } from "@/features/impact/types/spread";
import type { SpreadFile } from "@/features/impact/types/spread-file";

type Json = Record<string, unknown>;

// 아래 한도와 정규식은 엔진(shared/impact.js)과 같아야 두 결과가 어긋나지 않는다
const MAX_FILES: number = 20000;
const MAX_PATH_LENGTH: number = 200;
const SHA: RegExp = /^[0-9a-f]{40}$/;
const CODE_FILE: RegExp = /\.[cm]?[jt]sx?$/;
const DOCUMENT_FILE: RegExp = /\.(md|txt)$/i;
const CONFIG_FILE: RegExp = /(^|\/)(tsconfig[^/]*\.json|jsconfig\.json|package\.json)$/;

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isIndexList(value: unknown, size: number): value is number[] {
  return Array.isArray(value) && value.length <= size && new Set(value).size === value.length
    && value.every((item: unknown): boolean => isCount(item) && item < size);
}

export function readImportGraph(value: unknown): ImportGraph | null {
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

export function parseImportGraph(text: string): ImportGraph | null {
  try {
    return readImportGraph(JSON.parse(text));
  } catch {
    return null;
  }
}

export function makeSpread(graph: ImportGraph, paths: readonly string[]): Spread {
  const indexByPath: Map<string, number> = new Map(graph.files.map((file: string, index: number): [string, number] => [file, index]));
  const inputs: string[] = [...new Set(paths)];
  const starts: string[] = inputs.filter((path: string): boolean => indexByPath.has(path));
  const unknown: string[] = inputs.filter((path: string): boolean => !indexByPath.has(path));
  const docs: string[] = unknown.filter((path: string): boolean => DOCUMENT_FILE.test(path));
  const seen: Set<number> = new Set(starts.map((path: string): number => indexByPath.get(path) as number));
  const files: SpreadFile[] = [];
  const hops: ImpactHop[] = [];
  let currentFiles: number[] = [...seen];
  let total: number = 0;
  for (let hop: number = 1; currentFiles.length > 0; hop += 1) {
    const next: Map<number, number> = new Map();
    for (const file of currentFiles) {
      for (const importer of graph.importers[file]) {
        if (!seen.has(importer)) {
          seen.add(importer);
          next.set(importer, file);
        }
      }
    }
    currentFiles = [...next.keys()].sort((left: number, right: number): number => left - right);
    if (currentFiles.length === 0) {
      break;
    }
    const tests: number = currentFiles.filter((file: number): boolean => graph.tests.has(file)).length;
    total += currentFiles.length;
    hops.push({ hop: hop, files: currentFiles.length, tests: tests, total: total });
    files.push(...currentFiles.map((file: number): SpreadFile => (
      { path: graph.files[file], hop: hop, test: graph.tests.has(file), via: graph.files[next.get(file) as number] }
    )));
  }

  const reasons: string[] = [];
  const countStarts = (isMatch: (path: string) => boolean): number => starts.filter(isMatch).length;
  const missedCodeCount: number = unknown.filter((path: string): boolean => CODE_FILE.test(path)).length;
  const missedOtherCount: number = unknown.length - docs.length - missedCodeCount;
  if (missedCodeCount > 0) {
    reasons.push(`파일 ${missedCodeCount}개는 표에 없어 알 수 없어요. 표를 만든 뒤에 생겼거나 표에 싣지 못한 파일이에요.`);
  }
  if (missedOtherCount > 0) {
    reasons.push(`파일 ${missedOtherCount}개는 표에 없어 알 수 없어요. JS/TS 파일이 아니고, import 로 가져다 쓰는 파일도 찾지 못했어요.`);
  }
  const notCodeCount: number = countStarts((path: string): boolean => !CODE_FILE.test(path));
  if (notCodeCount > 0) {
    reasons.push(`JS/TS 가 아닌 파일 ${notCodeCount}개는 import 로 이어진 곳만 따라갔어요.`);
  }
  const globalCount: number = countStarts((path: string): boolean => graph.ambient.has(indexByPath.get(path) as number));
  if (globalCount > 0) {
    reasons.push(`파일 ${globalCount}개는 전역 선언이라 import 하지 않아도 쓰일 수 있어요.`);
  }
  if (inputs.some((path: string): boolean => CONFIG_FILE.test(path))) {
    reasons.push("import 를 푸는 설정 파일(tsconfig, jsconfig, package.json)이라 어디까지 닿는지 알 수 없어요.");
  }
  if (graph.brokenConfigs > 0) {
    reasons.push(`tsconfig ${graph.brokenConfigs}개를 온전히 읽지 못했어요.`);
  }
  if (graph.unparsed > 0) {
    reasons.push(`.vue .svelte .astro .mdx 파일 ${graph.unparsed}개는 안의 import 를 읽지 못해요.`);
  }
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

const RING_STEP: number = 70;
const DOT_SPACING: number = 16;
const PADDING: number = 40;

export function moveAnglesApart(wantedAngles: readonly number[], minGap: number): number[] {
  const angles: number[] = [...wantedAngles];
  for (let index: number = 1; index < angles.length; index += 1) {
    angles[index] = Math.max(angles[index], angles[index - 1] + minGap);
  }
  const lastIndex: number = angles.length - 1;
  if (lastIndex > 0) {
    angles[lastIndex] = Math.min(angles[lastIndex], angles[0] + 2 * Math.PI - minGap);
    for (let index: number = lastIndex - 1; index >= 0; index -= 1) {
      angles[index] = Math.min(angles[index], angles[index + 1] - minGap);
    }
  }
  return angles;
}

export function layoutRings(spread: Spread, maxDots: number): RingLayout {
  const drawnFiles: readonly SpreadFile[] = spread.files.slice(0, maxDots);
  const dots: RingDot[] = [];
  const angleByPath: Map<string, number> = new Map();
  const rings: { hop: number; radius: number }[] = [];
  function placeRing(ringFiles: readonly { path: string; test: boolean; via?: string }[], hop: number, minRadius: number): number {
    const radius: number = ringFiles.length === 1 && hop === 0 ? 0 : Math.max(minRadius, (ringFiles.length * DOT_SPACING) / (2 * Math.PI));
    const evenAngles: number[] = ringFiles.map((_, index: number): number => (2 * Math.PI * (index + 0.5)) / ringFiles.length - Math.PI / 2);
    const gap: number = DOT_SPACING / radius;
    const wantedAngles: number[] = ringFiles.map((file, index: number): number => {
      const siblings: number[] = ringFiles.flatMap((other, siblingIndex: number): number[] => (other.via === file.via ? [siblingIndex] : []));
      return (angleByPath.get(file.via ?? "") ?? 0) + (index - (siblings[0] + siblings[siblings.length - 1]) / 2) * gap;
    });
    const angles: number[] = hop < 2 ? evenAngles : moveAnglesApart(wantedAngles, gap);
    ringFiles.forEach((file: { path: string; test: boolean }, index: number): void => {
      angleByPath.set(file.path, angles[index]);
      dots.push({ path: file.path, hop: hop, test: file.test, x: radius * Math.cos(angles[index]), y: radius * Math.sin(angles[index]) });
    });
    return radius;
  }
  let radius: number = placeRing(spread.starts.map((path: string) => ({ path: path, test: false })), 0, 48);
  for (const hop of spread.hops) {
    const ring: SpreadFile[] = drawnFiles.filter((file: SpreadFile): boolean => file.hop === hop.hop)
      .sort((left: SpreadFile, right: SpreadFile): number => (angleByPath.get(left.via) ?? 0) - (angleByPath.get(right.via) ?? 0));
    if (ring.length === 0) {
      break;
    }
    radius = placeRing(ring, hop.hop, radius + RING_STEP);
    rings.push({ hop: hop.hop, radius: radius });
  }
  const dotByPath: Map<string, RingDot> = new Map(dots.map((dot: RingDot): [string, RingDot] => [dot.path, dot]));
  const lines: RingLine[] = drawnFiles.flatMap((file: SpreadFile): RingLine[] => {
    const from: RingDot | undefined = dotByPath.get(file.via);
    const to: RingDot | undefined = dotByPath.get(file.path);
    return from === undefined || to === undefined ? [] : [{ from: file.via, to: file.path, x1: from.x, y1: from.y, x2: to.x, y2: to.y }];
  });
  const firstOmitted: SpreadFile | undefined = spread.files[drawnFiles.length];
  return {
    dots: dots,
    lines: lines,
    rings: rings,
    halfSize: radius + PADDING,
    omittedCount: spread.files.length - drawnFiles.length,
    firstOmittedHop: firstOmitted === undefined ? null : { hop: firstOmitted.hop, isPartial: drawnFiles.some((file: SpreadFile): boolean => file.hop === firstOmitted.hop) },
  };
}
