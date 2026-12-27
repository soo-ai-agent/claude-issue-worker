// 테스터가 낸 import 표(누가 누구를 가져다 쓰는지)를 읽는다. 모양이 하나라도 다르면 통째로 버린다
import type { ImportGraph } from "@/features/impact/types";

// 아래 한도는 엔진(shared/impact 의 graph.js, files.js)과 같아야 두 결과가 어긋나지 않는다
const MAX_FILES = 20000;
const MAX_PATH_LENGTH = 200;
const SHA = /^[0-9a-f]{40}$/;

export function parseImportGraph(text: string): ImportGraph | null {
  try {
    return readImportGraph(JSON.parse(text));
  } catch {
    return null;
  }
}

export function readImportGraph(value: unknown): ImportGraph | null {
  if (!isObject(value) || value.version !== 1) {
    return null;
  }
  const { sha, scanned, files, importers, tests, ambient, unresolved } = value;
  const { hidden, brokenConfigs, unparsed } = value;
  if (typeof sha !== "string" || !SHA.test(sha) || !isCount(scanned)) {
    return null;
  }
  if (value.tooLarge === true) {
    return makeTooLargeGraph(sha, scanned);
  }
  if (!isFileList(files)) {
    return null;
  }
  const fileCount = files.length;
  if (!isImporterTable(importers, fileCount) || !isUnresolvedTable(unresolved, fileCount)) {
    return null;
  }
  if (!isIndexList(tests, fileCount) || !isIndexList(ambient, fileCount)) {
    return null;
  }
  if (!isCount(hidden) || !isCount(brokenConfigs) || !isCount(unparsed)) {
    return null;
  }
  return {
    sha,
    tooLarge: false,
    files,
    importers,
    tests: new Set(tests),
    ambient: new Set(ambient),
    unresolved: new Map(unresolved),
    hidden,
    brokenConfigs,
    unparsed,
    scanned,
  };
}

function makeTooLargeGraph(sha: string, scanned: number): ImportGraph {
  return {
    sha,
    tooLarge: true,
    files: [],
    importers: [],
    tests: new Set(),
    ambient: new Set(),
    unresolved: new Map(),
    hidden: 0,
    brokenConfigs: 0,
    unparsed: 0,
    scanned,
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function hasNoRepeats(list: unknown[]): boolean {
  return new Set(list).size === list.length;
}

function isFileList(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= MAX_FILES &&
    hasNoRepeats(value) &&
    value.every(isFilePath)
  );
}

function isFilePath(value: unknown): boolean {
  return typeof value === "string" && value !== "" && value.length <= MAX_PATH_LENGTH;
}

// 표는 파일을 이름 대신 files 목록의 몇 번째인지(index)로 적는다
function isIndex(value: unknown, fileCount: number): boolean {
  return isCount(value) && value < fileCount;
}

function isIndexList(value: unknown, fileCount: number): value is number[] {
  return (
    Array.isArray(value) &&
    value.length <= fileCount &&
    hasNoRepeats(value) &&
    value.every((index) => isIndex(index, fileCount))
  );
}

// 파일마다 그 파일을 가져다 쓰는 파일의 목록. 예: [[2, 3], [], [1]]
function isImporterTable(value: unknown, fileCount: number): value is number[][] {
  return (
    Array.isArray(value) &&
    value.length === fileCount &&
    value.every((importers) => isIndexList(importers, fileCount))
  );
}

// 파일과 그 파일에서 풀지 못한 import 의 수. 예: [[1, 2], [3, 1]]
function isUnresolvedTable(value: unknown, fileCount: number): value is [number, number][] {
  return (
    Array.isArray(value) &&
    value.length <= fileCount &&
    value.every((pair) => isUnresolvedPair(pair, fileCount))
  );
}

function isUnresolvedPair(value: unknown, fileCount: number): boolean {
  return (
    Array.isArray(value) && value.length === 2 && isIndex(value[0], fileCount) && isCount(value[1])
  );
}
