#!/usr/bin/env node
// 일꾼 Claude 가 승인 없이 아무 파일이나 덮지 못하게, 출력 파일은 인자가 아닌 환경변수로만 받는다
import fs from "node:fs";
import { parseArgs } from "node:util";
import { findImpact } from "./impact/find.ts";
import { makeImportGraph } from "./impact/graph.ts";
import { formatImpact, makeImpactJson } from "./impact/report.ts";
import type { Impact } from "./impact/types.ts";
import { UnsupportedError } from "./impact/typescript.ts";

const EXIT_OK: number = 0;
const EXIT_FAILED: number = 1;
const EXIT_UNSUPPORTED: number = 2;

const ONLY_DIGITS: RegExp = /^\d+$/; // "200"

interface Arguments {
  paths: string[];
  cursor: number;
  hasStdin: boolean;
  hasNoPaths: boolean;
}

function printError(title: string, error: unknown): void {
  const reason: string = error instanceof Error ? error.message : String(error);
  console.error(`${title}: ${reason}`.split("\n")[0]);
}

function readArguments(argv: string[]): Arguments {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      cursor: { type: "string", default: "0" },
      stdin0: { type: "boolean", default: false },
    },
  });
  if (!ONLY_DIGITS.test(values.cursor)) {
    throw new Error("--cursor 는 숫자여야 해요");
  }
  const hasNoPaths: boolean = !values.stdin0 && positionals.length === 0;
  return { paths: positionals, cursor: Number(values.cursor), hasStdin: values.stdin0, hasNoPaths };
}

function readStdinPaths(): string[] {
  return fs.readFileSync(0, "utf8").split("\0").filter(Boolean);
}

function writeGraph(file: string): void {
  const graph: string = JSON.stringify(makeImportGraph(process.cwd()));
  fs.writeFileSync(file, graph + "\n");
}

function writeImpactJson(impact: Impact, file: string): void {
  try {
    const json: string = JSON.stringify(makeImpactJson(impact), null, 2);
    fs.writeFileSync(file, json + "\n");
  } catch (error: unknown) {
    printError("영향 범위 JSON 을 쓰지 못했어요", error);
  }
}

function printImpact(input: Arguments, jsonFile: string): void {
  const paths: string[] = input.hasStdin ? [...input.paths, ...readStdinPaths()] : input.paths;
  const impact: Impact = findImpact(process.cwd(), paths, { cursor: input.cursor });
  if (input.hasNoPaths) {
    return;
  }
  process.stdout.write(formatImpact(impact));
  if (jsonFile !== "") {
    writeImpactJson(impact, jsonFile);
  }
}

function main(argv: string[]): number {
  let input: Arguments;
  try {
    input = readArguments(argv);
  } catch {
    console.error("사용법: node impact.ts [--cursor N] [--stdin0] [--] <저장소 기준 경로>...");
    return EXIT_FAILED;
  }

  const { IMPACT_GRAPH_FILE = "", IMPACT_JSON_FILE = "" }: NodeJS.ProcessEnv = process.env;
  const isGraphAsked: boolean = IMPACT_GRAPH_FILE !== "" && input.hasNoPaths;
  try {
    if (isGraphAsked) {
      writeGraph(IMPACT_GRAPH_FILE);
    } else {
      printImpact(input, IMPACT_JSON_FILE);
    }
    return EXIT_OK;
  } catch (error: unknown) {
    if (error instanceof UnsupportedError) {
      return EXIT_UNSUPPORTED;
    }
    printError(isGraphAsked ? "영향 범위 표 오류" : "영향 범위 계산 오류", error);
    return EXIT_FAILED;
  }
}

process.exitCode = main(process.argv.slice(2));
