import type { FileIndex } from "@/features/impact/types/file-index";
import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImpactHop } from "@/features/impact/types/impact-hop";
import type { ImportGraph } from "@/features/impact/types/import-graph";
import type { Spread } from "@/features/impact/types/spread";
import type { SpreadFile } from "@/features/impact/types/spread-file";

// 아래 정규식은 엔진(shared/impact 의 files.js, find.js)과 같아야 두 결과가 어긋나지 않는다
// 예: a.js a.tsx a.mjs a.cts
const CODE_FILE: RegExp = /\.[cm]?[jt]sx?$/;
// 예: README.md notes.TXT
const DOCUMENT_FILE: RegExp = /\.(md|txt)$/i;
// 예: tsconfig.json ui/tsconfig.app.json package.json
const CONFIG_FILE: RegExp = /(^|\/)(tsconfig[^/]*\.json|jsconfig\.json|package\.json)$/;

export function makeSpread(graph: ImportGraph, paths: readonly string[]): Spread {
  const indexByPath: Map<string, number> = new Map<string, FileIndex>();
  graph.files.forEach((path: string, index: number): Map<string, number> => indexByPath.set(path, index));

  const startPaths: string[] = [];
  const startIndexes: FileIndex[] = [];
  const unknownPaths: string[] = [];
  for (const path of new Set(paths)) {
    const index: number | undefined = indexByPath.get(path);
    if (index === undefined) {
      unknownPaths.push(path);
    } else {
      startPaths.push(path);
      startIndexes.push(index);
    }
  }

  const filesByHop: SpreadFile[][] = findFilesByHop(graph, startIndexes);
  const files: SpreadFile[] = filesByHop.flat();
  const reachedPaths: Set<string> = new Set([...startPaths, ...files.map((file: SpreadFile): string => file.path)]);
  const reasons: string[] = [...findPathReasons(graph, startPaths, unknownPaths), ...findTableReasons(graph, reachedPaths)];
  return {
    starts: startPaths,
    unknown: unknownPaths,
    docs: unknownPaths.filter((path: string): boolean => DOCUMENT_FILE.test(path)),
    files,
    hops: makeHops(filesByHop),
    total: files.length,
    tests: countTests(files),
    coverage: reasons.length > 0 ? ImpactCoverage.PARTIAL : ImpactCoverage.COMPLETE,
    reasons,
  };
}

function findFilesByHop(graph: ImportGraph, startIndexes: readonly FileIndex[]): SpreadFile[][] {
  const filesByHop: SpreadFile[][] = [];
  const seen: Set<number> = new Set(startIndexes);
  let viaByIndex: Map<number, number> = findImporters(graph, startIndexes, seen);
  while (viaByIndex.size > 0) {
    const hop: number = filesByHop.length + 1;
    const hopFiles: SpreadFile[] = [];
    const found: [number, number][] = [...viaByIndex].sort(([left]: [number, number], [right]: [number, number]): number => left - right);
    for (const [index, via] of found) {
      seen.add(index);
      hopFiles.push({
        path: graph.files[index],
        hop,
        test: graph.tests.has(index),
        via: graph.files[via],
      });
    }
    filesByHop.push(hopFiles);
    const foundIndexes: number[] = found.map(([index]: [number, number]): number => index);
    viaByIndex = findImporters(graph, foundIndexes, seen);
  }
  return filesByHop;
}

function findImporters(graph: ImportGraph, indexes: readonly FileIndex[], seen: Set<FileIndex>): Map<number, number> {
  const viaByIndex: Map<number, number> = new Map<FileIndex, FileIndex>();
  for (const index of indexes) {
    for (const importer of graph.importers[index]) {
      if (!seen.has(importer) && !viaByIndex.has(importer)) {
        viaByIndex.set(importer, index);
      }
    }
  }
  return viaByIndex;
}

function makeHops(filesByHop: readonly SpreadFile[][]): ImpactHop[] {
  let total: number = 0;
  return filesByHop.map((files: readonly SpreadFile[], index: number) => {
    total += files.length;
    return { hop: index + 1, files: files.length, tests: countTests(files), total };
  });
}

function countTests(files: readonly SpreadFile[]): number {
  return files.filter((file: SpreadFile): boolean => file.test).length;
}

function findPathReasons(graph: ImportGraph, startPaths: readonly string[], unknownPaths: readonly string[]): string[] {
  const globalPaths: Set<string> = new Set([...graph.ambient].map((index: number): string => graph.files[index]));
  const unknownCode: string[] = unknownPaths.filter((path: string): boolean => CODE_FILE.test(path));
  const unknownOthers: string[] = unknownPaths.filter((path: string): boolean => !CODE_FILE.test(path) && !DOCUMENT_FILE.test(path));
  const notCode: string[] = startPaths.filter((path: string): boolean => !CODE_FILE.test(path));
  const globals: string[] = startPaths.filter((path: string): boolean => globalPaths.has(path));
  const hasConfig: boolean = [...startPaths, ...unknownPaths].some((path: string): boolean => CONFIG_FILE.test(path));

  const reasons: string[] = [];
  if (unknownCode.length > 0) {
    reasons.push(`파일 ${unknownCode.length}개는 표에 없어 알 수 없어요. 표를 만든 뒤에 생겼거나 표에 싣지 못한 파일이에요.`);
  }
  if (unknownOthers.length > 0) {
    reasons.push(`파일 ${unknownOthers.length}개는 표에 없어 알 수 없어요. JS/TS 파일이 아니고, import 로 가져다 쓰는 파일도 찾지 못했어요.`);
  }
  if (notCode.length > 0) {
    reasons.push(`JS/TS 가 아닌 파일 ${notCode.length}개는 import 로 이어진 곳만 따라갔어요.`);
  }
  if (globals.length > 0) {
    reasons.push(`파일 ${globals.length}개는 전역 선언이라 import 하지 않아도 쓰일 수 있어요.`);
  }
  if (hasConfig) {
    reasons.push("import 를 푸는 설정 파일(tsconfig, jsconfig, package.json)이라 어디까지 닿는지 알 수 없어요.");
  }
  return reasons;
}

function findTableReasons(graph: ImportGraph, reachedPaths: Set<string>): string[] {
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

// 이미 닿은 파일의 import 는 풀지 못했어도 결과가 달라지지 않으므로 세지 않는다
function countUnresolved(graph: ImportGraph, reachedPaths: Set<string>): number {
  let count: number = 0;
  for (const [index, misses] of graph.unresolved) {
    if (!reachedPaths.has(graph.files[index])) {
      count += misses;
    }
  }
  return count;
}
