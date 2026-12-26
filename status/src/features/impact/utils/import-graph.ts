import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImpactHop } from "@/features/impact/types/impact-hop";
import type { ImportGraph } from "@/features/impact/types/import-graph";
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

function isIndex(value: unknown, size: number): value is number {
  return isCount(value) && value < size;
}

function isIndexList(value: unknown, size: number): value is number[] {
  return Array.isArray(value) && value.length <= size && new Set(value).size === value.length
    && value.every((item: unknown): boolean => isIndex(item, size));
}

function isFilePath(value: unknown): value is string {
  return typeof value === "string" && value !== "" && value.length <= MAX_PATH_LENGTH;
}

function isFileList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= MAX_FILES && new Set(value).size === value.length && value.every(isFilePath);
}

function isImporterTable(value: unknown, size: number): value is number[][] {
  return Array.isArray(value) && value.length === size && value.every((importers: unknown): boolean => isIndexList(importers, size));
}

function isUnresolvedTable(value: unknown, size: number): value is [number, number][] {
  return Array.isArray(value) && value.length <= size
    && value.every((pair: unknown): boolean => Array.isArray(pair) && pair.length === 2 && isIndex(pair[0], size) && isCount(pair[1]));
}

function makeTooLargeGraph(sha: string, scanned: number): ImportGraph {
  return {
    sha: sha,
    tooLarge: true,
    files: [],
    importers: [],
    tests: new Set(),
    ambient: new Set(),
    unresolved: new Map(),
    hidden: 0,
    brokenConfigs: 0,
    unparsed: 0,
    scanned: scanned,
  };
}

export function readImportGraph(value: unknown): ImportGraph | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  const json: Json = value as Json;
  if (json.version !== 1 || typeof json.sha !== "string" || !SHA.test(json.sha) || !isCount(json.scanned)) {
    return null;
  }
  if (json.tooLarge === true) {
    return makeTooLargeGraph(json.sha, json.scanned);
  }
  if (!isFileList(json.files)) {
    return null;
  }
  const size: number = json.files.length;
  if (!isImporterTable(json.importers, size) || !isIndexList(json.tests, size) || !isIndexList(json.ambient, size) || !isUnresolvedTable(json.unresolved, size)) {
    return null;
  }
  if (!isCount(json.hidden) || !isCount(json.brokenConfigs) || !isCount(json.unparsed)) {
    return null;
  }
  return {
    sha: json.sha,
    tooLarge: false,
    files: json.files,
    importers: json.importers,
    tests: new Set(json.tests),
    ambient: new Set(json.ambient),
    unresolved: new Map(json.unresolved),
    hidden: json.hidden,
    brokenConfigs: json.brokenConfigs,
    unparsed: json.unparsed,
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

function findNextFiles(graph: ImportGraph, currentFiles: readonly number[], seen: ReadonlySet<number>): Map<number, number> {
  const viaByFile: Map<number, number> = new Map();
  for (const file of currentFiles) {
    for (const importer of graph.importers[file]) {
      if (!seen.has(importer) && !viaByFile.has(importer)) {
        viaByFile.set(importer, file);
      }
    }
  }
  return viaByFile;
}

function findFilesByHop(graph: ImportGraph, startFiles: readonly number[]): SpreadFile[][] {
  const filesByHop: SpreadFile[][] = [];
  const seen: Set<number> = new Set(startFiles);
  let viaByFile: Map<number, number> = findNextFiles(graph, startFiles, seen);
  while (viaByFile.size > 0) {
    const hopFiles: SpreadFile[] = [];
    const currentFiles: number[] = [...viaByFile.keys()].sort((left: number, right: number): number => left - right);
    for (const file of currentFiles) {
      seen.add(file);
      hopFiles.push({ path: graph.files[file], hop: filesByHop.length + 1, test: graph.tests.has(file), via: graph.files[viaByFile.get(file) as number] });
    }
    filesByHop.push(hopFiles);
    viaByFile = findNextFiles(graph, currentFiles, seen);
  }
  return filesByHop;
}

function countTests(files: readonly SpreadFile[]): number {
  return files.filter((file: SpreadFile): boolean => file.test).length;
}

function makeHops(filesByHop: readonly (readonly SpreadFile[])[]): ImpactHop[] {
  let total: number = 0;
  return filesByHop.map((files: readonly SpreadFile[], index: number): ImpactHop => {
    total += files.length;
    return { hop: index + 1, files: files.length, tests: countTests(files), total: total };
  });
}

function makePathReasons(graph: ImportGraph, starts: readonly string[], unknown: readonly string[]): string[] {
  const globalFiles: Set<string> = new Set([...graph.ambient].map((file: number): string => graph.files[file]));
  const missedCodeCount: number = unknown.filter((path: string): boolean => CODE_FILE.test(path)).length;
  const missedOtherCount: number = unknown.filter((path: string): boolean => !CODE_FILE.test(path) && !DOCUMENT_FILE.test(path)).length;
  const notCodeCount: number = starts.filter((path: string): boolean => !CODE_FILE.test(path)).length;
  const globalCount: number = starts.filter((path: string): boolean => globalFiles.has(path)).length;
  const reasons: string[] = [];
  if (missedCodeCount > 0) {
    reasons.push(`파일 ${missedCodeCount}개는 표에 없어 알 수 없어요. 표를 만든 뒤에 생겼거나 표에 싣지 못한 파일이에요.`);
  }
  if (missedOtherCount > 0) {
    reasons.push(`파일 ${missedOtherCount}개는 표에 없어 알 수 없어요. JS/TS 파일이 아니고, import 로 가져다 쓰는 파일도 찾지 못했어요.`);
  }
  if (notCodeCount > 0) {
    reasons.push(`JS/TS 가 아닌 파일 ${notCodeCount}개는 import 로 이어진 곳만 따라갔어요.`);
  }
  if (globalCount > 0) {
    reasons.push(`파일 ${globalCount}개는 전역 선언이라 import 하지 않아도 쓰일 수 있어요.`);
  }
  if ([...starts, ...unknown].some((path: string): boolean => CONFIG_FILE.test(path))) {
    reasons.push("import 를 푸는 설정 파일(tsconfig, jsconfig, package.json)이라 어디까지 닿는지 알 수 없어요.");
  }
  return reasons;
}

function countUnresolved(graph: ImportGraph, reachedPaths: ReadonlySet<string>): number {
  let count: number = 0;
  for (const [file, misses] of graph.unresolved) {
    if (!reachedPaths.has(graph.files[file])) {
      count += misses;
    }
  }
  return count;
}

function makeTableReasons(graph: ImportGraph, reachedPaths: ReadonlySet<string>): string[] {
  const unresolvedCount: number = countUnresolved(graph, reachedPaths);
  const reasons: string[] = [];
  if (graph.brokenConfigs > 0) {
    reasons.push(`tsconfig ${graph.brokenConfigs}개를 온전히 읽지 못했어요.`);
  }
  if (graph.unparsed > 0) {
    reasons.push(`.vue .svelte .astro .mdx 파일 ${graph.unparsed}개는 안의 import 를 읽지 못해요.`);
  }
  if (unresolvedCount > 0) {
    reasons.push(`어디를 가리키는지 풀지 못한 import 가 ${unresolvedCount}건 있어요.`);
  }
  if (graph.hidden > 0) {
    reasons.push(`이름에 특수한 글자가 들었거나 너무 긴 파일 ${graph.hidden}개는 표에 싣지 않았어요.`);
  }
  return reasons;
}

export function makeSpread(graph: ImportGraph, paths: readonly string[]): Spread {
  const indexByPath: Map<string, number> = new Map(graph.files.map((file: string, index: number): [string, number] => [file, index]));
  const inputs: string[] = [...new Set(paths)];
  const starts: string[] = inputs.filter((path: string): boolean => indexByPath.has(path));
  const unknown: string[] = inputs.filter((path: string): boolean => !indexByPath.has(path));
  const filesByHop: SpreadFile[][] = findFilesByHop(graph, starts.map((path: string): number => indexByPath.get(path) as number));
  const files: SpreadFile[] = filesByHop.flat();
  const reachedPaths: Set<string> = new Set([...starts, ...files.map((file: SpreadFile): string => file.path)]);
  const reasons: string[] = [...makePathReasons(graph, starts, unknown), ...makeTableReasons(graph, reachedPaths)];
  return {
    starts: starts,
    unknown: unknown,
    docs: unknown.filter((path: string): boolean => DOCUMENT_FILE.test(path)),
    files: files,
    hops: makeHops(filesByHop),
    total: files.length,
    tests: countTests(files),
    coverage: reasons.length > 0 ? ImpactCoverage.PARTIAL : ImpactCoverage.COMPLETE,
    reasons: reasons,
  };
}
