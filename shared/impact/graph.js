// 이 파일이 하는 일: 저장소 전체의 import 표를 만든다. 대시보드가 이 표로 어느 파일이든 영향 범위를 그린다
//
// 표를 작게 하려고 파일을 이름 대신 files 목록의 번호로 적는다
const { countUnparsedFiles, isTest, isUnsafeText } = require("./files");
const { scanImports } = require("./scan");
const { ts } = require("./typescript");

const GRAPH_MAX_FILES = 20000;
const GRAPH_MAX_EDGES = 200000;

function countByFile(unresolved) {
  const counts = new Map();
  for (const { from } of unresolved) {
    const count = counts.get(from) || 0;
    counts.set(from, count + 1);
  }
  return counts;
}

function makeImportGraph(folder, { maxFiles = GRAPH_MAX_FILES, maxEdges = GRAPH_MAX_EDGES } = {}) {
  const scanned = scanImports(folder);
  if (!scanned) {
    return null;
  }
  const { codeFiles, importers, edges } = scanned;
  const counts = { scanned: codeFiles.length, edges, tsVersion: ts.version };

  const listed = new Set([...codeFiles, ...importers.keys()]);
  const files = [...listed].filter((file) => !isUnsafeText(file)).sort();
  if (files.length > maxFiles || edges > maxEdges) {
    return { version: 1, tooLarge: true, ...counts };
  }

  const numbers = new Map(files.map((file, number) => [file, number]));

  // files 에 없는 이름(이름이 위험해서 뺀 파일)은 번호가 없으므로 버린다
  function listNumbers(names) {
    const known = [...names].filter((name) => numbers.has(name));
    return known.map((name) => numbers.get(name)).sort((left, right) => left - right);
  }

  const unresolvedCounts = countByFile(scanned.unresolved);
  const unresolvedNumbers = listNumbers(unresolvedCounts.keys());
  return {
    version: 1,
    files,
    importers: files.map((file) => listNumbers(importers.get(file) || [])),
    tests: listNumbers(files.filter(isTest)),
    ambient: listNumbers(scanned.globalFiles),
    unresolved: unresolvedNumbers.map((number) => [number, unresolvedCounts.get(files[number])]),
    hidden: listed.size - files.length,
    brokenConfigs: scanned.brokenConfigs.size,
    unparsed: countUnparsedFiles(scanned.files),
    ...counts,
  };
}

module.exports = { makeImportGraph };
