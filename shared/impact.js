#!/usr/bin/env node
// 일꾼 Claude 가 승인 없이 아무 파일이나 덮지 못하게, 출력 파일은 인자가 아닌 환경변수로만 받는다
const fs = require("fs");
const { findImpact } = require("./impact/find");
const { makeImportGraph } = require("./impact/graph");
const { formatImpact, makeImpactJson } = require("./impact/report");

const EXIT_OK = 0;
const EXIT_FAILED = 1;
const EXIT_UNSUPPORTED = 2;

const ONLY_DIGITS = /^\d+$/; // "200"

function printError(title, error) {
  const message = `${title}: ${error.message}`;
  console.error(message.split("\n")[0]);
}

function writeJson(result, file) {
  try {
    const json = JSON.stringify(makeImpactJson(result), null, 2);
    fs.writeFileSync(file, json + "\n");
  } catch (error) {
    printError("영향 범위 JSON 을 쓰지 못했어요", error);
  }
}

function writeGraph(file) {
  try {
    const graph = makeImportGraph(process.cwd());
    if (!graph) {
      return EXIT_UNSUPPORTED;
    }
    fs.writeFileSync(file, JSON.stringify(graph) + "\n");
    return EXIT_OK;
  } catch (error) {
    printError("영향 범위 표 오류", error);
    return EXIT_FAILED;
  }
}

function readArguments(argv) {
  const input = { isValid: true, paths: [], cursor: 0, hasStdin: false };
  const rest = [...argv];
  while (rest.length > 0) {
    const argument = rest.shift();
    if (argument === "--") {
      input.paths.push(...rest);
      return input;
    }
    if (argument === "--stdin0") {
      input.hasStdin = true;
    } else if (argument === "--cursor" && ONLY_DIGITS.test(rest[0] || "")) {
      input.cursor = Number(rest.shift());
    } else if (argument.startsWith("-")) {
      return { ...input, isValid: false };
    } else {
      input.paths.push(argument);
    }
  }
  return input;
}

function main(argv) {
  const { isValid, paths, cursor, hasStdin } = readArguments(argv);
  if (!isValid) {
    console.error("사용법: node impact.js [--cursor N] [--stdin0] [--] <저장소 기준 경로>...");
    return EXIT_FAILED;
  }
  if (hasStdin) {
    const stdinPaths = fs.readFileSync(0, "utf8").split("\0").filter(Boolean);
    paths.push(...stdinPaths);
  }

  const isImpactAsked = hasStdin || paths.length > 0;
  const { IMPACT_GRAPH_FILE, IMPACT_JSON_FILE } = process.env;
  if (IMPACT_GRAPH_FILE && !isImpactAsked) {
    return writeGraph(IMPACT_GRAPH_FILE);
  }

  let result;
  try {
    result = findImpact(process.cwd(), paths, { cursor });
  } catch (error) {
    printError("영향 범위 계산 오류", error);
    return EXIT_FAILED;
  }
  if (!result) {
    return EXIT_UNSUPPORTED;
  }
  if (!isImpactAsked) {
    return EXIT_OK;
  }
  process.stdout.write(formatImpact(result));
  if (IMPACT_JSON_FILE) {
    writeJson(result, IMPACT_JSON_FILE);
  }
  return EXIT_OK;
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

module.exports = { findImpact, formatImpact, makeImportGraph };
