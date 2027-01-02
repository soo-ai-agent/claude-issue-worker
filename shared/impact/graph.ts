import { countUnparsedFiles, isTest, isUnsafeText } from "./files.ts";
import { scanImports } from "./scan.ts";
import type { ImportScan, UnresolvedImport } from "./types.ts";

const GRAPH_MAX_FILES: number = 20000;
const GRAPH_MAX_EDGES: number = 200000;

interface GraphOptions {
  maxFiles?: number;
  maxEdges?: number;
}

interface GraphCounts {
  version: number;
  scanned: number;
  edges: number;
  tsVersion: string;
}

export interface TooLargeGraph extends GraphCounts {
  tooLarge: true;
}

export interface FullGraph extends GraphCounts {
  files: string[];
  importers: number[][];
  tests: number[];
  ambient: number[];
  unresolved: [file: number, count: number][];
  hidden: number;
  brokenConfigs: number;
  unparsed: number;
}

function countNumbers(numbers: number[]): [number, number][] {
  const groups: Map<number, number[]> = Map.groupBy(numbers, (number: number): number => number);
  return [...groups].map(([number, group]: [number, number[]]): [number, number] => [number, group.length]);
}

export function makeImportGraph(
  folder: string,
  { maxFiles = GRAPH_MAX_FILES, maxEdges = GRAPH_MAX_EDGES }: GraphOptions = {},
): TooLargeGraph | FullGraph {
  const scanned: ImportScan = scanImports(folder);
  const { codeFiles, importers, edges, tsVersion }: ImportScan = scanned;

  const listed: Set<string> = new Set([...codeFiles, ...importers.keys()]);
  const files: string[] = [...listed].filter((file: string): boolean => !isUnsafeText(file)).sort();
  if (files.length > maxFiles || edges > maxEdges) {
    return { version: 1, tooLarge: true, scanned: codeFiles.length, edges, tsVersion };
  }

  const fileNumbers: Map<string, number> = new Map(
    files.map((file: string, number: number): [string, number] => [file, number]),
  );

  function listNumbers(names: Iterable<string>): number[] {
    const numbers: number[] = [...names].flatMap((name: string): number | number[] => fileNumbers.get(name) ?? []);
    return numbers.sort((left: number, right: number): number => left - right);
  }

  const unresolvedFiles: string[] = scanned.unresolved.map((item: UnresolvedImport): string => item.from);
  return {
    version: 1,
    files,
    importers: files.map((file: string): number[] => listNumbers(importers.get(file) ?? [])),
    tests: listNumbers(files.filter(isTest)),
    ambient: listNumbers(scanned.globalFiles),
    unresolved: countNumbers(listNumbers(unresolvedFiles)),
    hidden: listed.size - files.length,
    brokenConfigs: scanned.brokenConfigs.size,
    unparsed: countUnparsedFiles(scanned.files),
    scanned: codeFiles.length,
    edges,
    tsVersion,
  };
}
