#!/usr/bin/env node
// 이 파일이 하는 일: 바뀐 파일을 import 하는 파일을 찾아 알려 주는 명령이다
//
// shared/impact 폴더의 파일을 이 차례로 읽으면 된다
//   files.js(파일 목록) → config.js(tsconfig, package.json) → resolve.js(import 한 줄이 가리키는 파일)
//   → scan.js(저장소 전체) → find.js(영향을 받는 파일) → report.js(글과 JSON), graph.js(대시보드의 표)
//
// 일꾼 Claude 가 승인 없이 아무 파일이나 덮지 못하게, 출력 파일은 인자가 아닌 환경변수로만 받는다
//   IMPACT_JSON_FILE: 영향 범위를 JSON 으로도 쓸 파일
//   IMPACT_GRAPH_FILE: 저장소 전체의 import 표를 쓸 파일. 경로를 하나도 주지 않았을 때만 쓴다
const fs = require("fs");
const { findImpact } = require("./impact/find");
const { makeImportGraph } = require("./impact/graph");
const { formatImpact, makeImpactJson } = require("./impact/report");

const EXIT_OK = 0;
const EXIT_FAILED = 1;
const EXIT_UNSUPPORTED = 2; // JS/TS 저장소가 아니거나 쓸 수 있는 typescript 가 없다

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
  // 경로를 주지 않으면 이 저장소에서 쓸 수 있는지만 종료 코드로 답한다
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
