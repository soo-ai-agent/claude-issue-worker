// 고친 파일에서 시작해, 그것을 가져다 쓰는 파일을 한 단계씩 바깥으로 따라간다
import {
  ImpactCoverage,
  type ImpactHop,
  type ImportGraph,
  type Spread,
  type SpreadFile,
} from "@/features/impact/types";

// 아래 정규식은 엔진(shared/impact 의 files.js, find.js)과 같아야 두 결과가 어긋나지 않는다
// 예: a.js a.tsx a.mjs a.cts
const CODE_FILE = /\.[cm]?[jt]sx?$/;
// 예: README.md notes.TXT
const DOCUMENT_FILE = /\.(md|txt)$/i;
// 예: tsconfig.json ui/tsconfig.app.json package.json
const CONFIG_FILE = /(^|\/)(tsconfig[^/]*\.json|jsconfig\.json|package\.json)$/;

export function makeSpread(graph: ImportGraph, paths: string[]): Spread {
  const indexByPath = new Map<string, number>();
  graph.files.forEach((path, index) => indexByPath.set(path, index));

  const startPaths: string[] = [];
  const startIndexes: number[] = [];
  const unknownPaths: string[] = [];
  for (const path of new Set(paths)) {
    const index = indexByPath.get(path);
    if (index === undefined) {
      unknownPaths.push(path);
    } else {
      startPaths.push(path);
      startIndexes.push(index);
    }
  }

  const filesByHop = findFilesByHop(graph, startIndexes);
  const files = filesByHop.flat();
  const reachedPaths = new Set([...startPaths, ...files.map((file) => file.path)]);
  const reasons = [
    ...findPathReasons(graph, startPaths, unknownPaths),
    ...findTableReasons(graph, reachedPaths),
  ];
  return {
    starts: startPaths,
    unknown: unknownPaths,
    docs: unknownPaths.filter((path) => DOCUMENT_FILE.test(path)),
    files,
    hops: makeHops(filesByHop),
    total: files.length,
    tests: countTests(files),
    coverage: reasons.length > 0 ? ImpactCoverage.PARTIAL : ImpactCoverage.COMPLETE,
    reasons,
  };
}

function findFilesByHop(graph: ImportGraph, startIndexes: number[]): SpreadFile[][] {
  const filesByHop: SpreadFile[][] = [];
  const seen = new Set(startIndexes);
  let viaByIndex = findImporters(graph, startIndexes, seen);
  while (viaByIndex.size > 0) {
    const hop = filesByHop.length + 1;
    const hopFiles: SpreadFile[] = [];
    const found = [...viaByIndex].sort(([left], [right]) => left - right);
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
    const foundIndexes = found.map(([index]) => index);
    viaByIndex = findImporters(graph, foundIndexes, seen);
  }
  return filesByHop;
}

// 아직 보지 않은 파일 가운데 indexes 의 파일을 가져다 쓰는 것과, 어느 파일을 거쳐 닿았는지(via)
function findImporters(graph: ImportGraph, indexes: number[], seen: Set<number>) {
  const viaByIndex = new Map<number, number>();
  for (const index of indexes) {
    for (const importer of graph.importers[index]) {
      if (!seen.has(importer) && !viaByIndex.has(importer)) {
        viaByIndex.set(importer, index);
      }
    }
  }
  return viaByIndex;
}

function makeHops(filesByHop: SpreadFile[][]): ImpactHop[] {
  let total = 0;
  return filesByHop.map((files, index) => {
    total += files.length;
    return { hop: index + 1, files: files.length, tests: countTests(files), total };
  });
}

function countTests(files: SpreadFile[]): number {
  return files.filter((file) => file.test).length;
}

// 고친 파일 때문에 영향 범위가 빠졌을 수 있는 까닭
function findPathReasons(graph: ImportGraph, startPaths: string[], unknownPaths: string[]) {
  const globalPaths = new Set([...graph.ambient].map((index) => graph.files[index]));
  const unknownCode = unknownPaths.filter((path) => CODE_FILE.test(path));
  const unknownOthers = unknownPaths.filter(
    (path) => !CODE_FILE.test(path) && !DOCUMENT_FILE.test(path),
  );
  const notCode = startPaths.filter((path) => !CODE_FILE.test(path));
  const globals = startPaths.filter((path) => globalPaths.has(path));
  const hasConfig = [...startPaths, ...unknownPaths].some((path) => CONFIG_FILE.test(path));

  const reasons: string[] = [];
  if (unknownCode.length > 0) {
    reasons.push(
      `파일 ${unknownCode.length}개는 표에 없어 알 수 없어요. 표를 만든 뒤에 생겼거나 표에 싣지 못한 파일이에요.`,
    );
  }
  if (unknownOthers.length > 0) {
    reasons.push(
      `파일 ${unknownOthers.length}개는 표에 없어 알 수 없어요. JS/TS 파일이 아니고, import 로 가져다 쓰는 파일도 찾지 못했어요.`,
    );
  }
  if (notCode.length > 0) {
    reasons.push(`JS/TS 가 아닌 파일 ${notCode.length}개는 import 로 이어진 곳만 따라갔어요.`);
  }
  if (globals.length > 0) {
    reasons.push(`파일 ${globals.length}개는 전역 선언이라 import 하지 않아도 쓰일 수 있어요.`);
  }
  if (hasConfig) {
    reasons.push(
      "import 를 푸는 설정 파일(tsconfig, jsconfig, package.json)이라 어디까지 닿는지 알 수 없어요.",
    );
  }
  return reasons;
}

// 표를 온전히 만들지 못해 영향 범위가 빠졌을 수 있는 까닭
function findTableReasons(graph: ImportGraph, reachedPaths: Set<string>) {
  const unresolvedCount = countUnresolved(graph, reachedPaths);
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
    reasons.push(
      `이름에 특수한 글자가 들었거나 너무 긴 파일 ${graph.hidden}개는 표에 싣지 않았어요.`,
    );
  }
  return reasons;
}

// 이미 닿은 파일의 import 는 풀지 못했어도 결과가 달라지지 않으므로 세지 않는다
function countUnresolved(graph: ImportGraph, reachedPaths: Set<string>): number {
  let count = 0;
  for (const [index, misses] of graph.unresolved) {
    if (!reachedPaths.has(graph.files[index])) {
      count += misses;
    }
  }
  return count;
}
