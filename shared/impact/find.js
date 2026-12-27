// 이 파일이 하는 일: 바뀐 파일에서 시작해 import 를 거꾸로 따라가며 영향을 받는 파일을 찾는다
const path = require("path");
const {
  CODE_FILE,
  countUnparsedFiles,
  getRelativePath,
  isInsidePath,
  isTest,
  isUnsafeText,
} = require("./files");
const { scanImports } = require("./scan");
const { ts } = require("./typescript");

const DOCUMENT_FILE = /\.(md|txt)$/i; // README.md, notes.txt
const CONFIG_FILE = /(^|\/)(tsconfig[^/]*\.json|jsconfig\.json|package\.json)$/; // tsconfig.app.json, ui/package.json

// 추적할 수 있는 파일이면 "" 를 돌려준다
function getSkipReason(scanned, file) {
  if (!isInsidePath(file)) {
    return "outside";
  }
  if (!scanned.files.has(file)) {
    return "untracked";
  }
  if (CODE_FILE.test(file) || scanned.importers.has(file)) {
    return "";
  }
  return DOCUMENT_FILE.test(file) ? "doc" : "unsupported";
}

function splitChangedPaths(scanned, changedPaths) {
  const starts = new Set();
  const skipped = [];
  for (const changedPath of changedPaths) {
    const absolutePath = path.resolve(scanned.root, changedPath);
    const file = getRelativePath(scanned.root, absolutePath);
    const reason = getSkipReason(scanned, file);
    if (reason === "") {
      starts.add(file);
    } else {
      skipped.push({ path: changedPath, reason });
    }
  }
  return { starts, skipped };
}

// 1홉은 바뀐 파일을 바로 import 하는 파일, 2홉은 1홉을 import 하는 파일이다
function listAffectedFiles(importers, starts) {
  const seen = new Set(starts);
  const affected = [];
  let current = [...starts];
  for (let hop = 1; current.length > 0; hop += 1) {
    const importing = current.flatMap((file) => [...(importers.get(file) || [])]);
    const newFiles = importing.filter((file) => !seen.has(file));
    current = [...new Set(newFiles)].sort();
    for (const file of current) {
      seen.add(file);
      affected.push({ path: file, hop, test: isTest(file) });
    }
  }
  return affected;
}

// total 은 그 홉까지 더한 수다
function countHops(files) {
  const rows = [];
  let total = 0;
  for (const hop of new Set(files.map((file) => file.hop))) {
    const hopFiles = files.filter((file) => file.hop === hop);
    const tests = hopFiles.filter((file) => file.test);
    total += hopFiles.length;
    rows.push({ hop, files: hopFiles.length, tests: tests.length, total });
  }
  return rows;
}

// 목록에 빠진 파일이 있을 수 있는 까닭을 모은다. 하나도 없으면 목록이 전부다
function listReasons({ scanned, changedPaths, starts, skipped, unresolved, hidden }) {
  const countSkipped = (reason) => skipped.filter((item) => item.reason === reason).length;
  const outsideCount = countSkipped("outside");
  const untrackedCount = countSkipped("untracked");
  const unsupportedCount = countSkipped("unsupported");
  const skippedCount = outsideCount + untrackedCount + unsupportedCount;
  const notCodeCount = [...starts].filter((file) => !CODE_FILE.test(file)).length;
  const globalCount = [...starts].filter((file) => scanned.globalFiles.has(file)).length;
  const unparsedCount = countUnparsedFiles(scanned.files);

  const reasons = [];
  if (skippedCount > 0) {
    // shared/lib.sh 가 「지워졌거나 목록에 없음 1」 같은 글을 찾아 읽으므로 글자를 바꾸지 않는다
    const details = [
      `저장소 밖 ${outsideCount}`,
      `지워졌거나 목록에 없음 ${untrackedCount}`,
      `JS/TS 가 아니고 import 하는 파일도 없음 ${unsupportedCount}`,
    ];
    reasons.push(`바뀐 파일 ${skippedCount}개는 추적하지 못했다(${details.join(", ")})`);
  }
  if (notCodeCount > 0) {
    reasons.push(`JS/TS 가 아닌 바뀐 파일 ${notCodeCount}개는 import 로 이어진 곳만 따라갔다`);
  }
  if (globalCount > 0) {
    reasons.push(
      `바뀐 파일 ${globalCount}개의 전역 선언(.d.ts, declare global, import/export 없는 .ts)은 import 없이도 쓰인다`,
    );
  }
  if (changedPaths.some((changedPath) => CONFIG_FILE.test(changedPath))) {
    reasons.push("바뀐 파일에 import 해석 설정(tsconfig, jsconfig, package.json)이 있다");
  }
  if (scanned.brokenConfigs.size > 0) {
    reasons.push(`tsconfig ${scanned.brokenConfigs.size}개를 온전히 읽지 못했다`);
  }
  if (unparsedCount > 0) {
    reasons.push(`.vue .svelte .astro .mdx 파일 ${unparsedCount}개는 안의 import 를 읽지 못한다`);
  }
  if (unresolved.length > 0) {
    reasons.push(`풀지 못한 import ${unresolved.length}건`);
  }
  if (hidden > 0) {
    reasons.push(
      `이름에 제어 문자나 백틱이 들었거나 이름이 200자를 넘는 파일 ${hidden}개는 싣지 않았다`,
    );
  }
  return reasons;
}

function getCoverage(reasons, isCut) {
  if (reasons.length > 0) {
    return "partial";
  }
  return isCut ? "truncated" : "complete";
}

function findImpact(
  folder,
  paths,
  { cursor = 0, maxFiles = 200, maxTests = 200, maxUnresolved = 20 } = {},
) {
  const scanned = scanImports(folder);
  if (!scanned) {
    return null;
  }
  const changedPaths = [...new Set(paths)];
  const { starts, skipped } = splitChangedPaths(scanned, changedPaths);
  const affected = listAffectedFiles(scanned.importers, starts);

  const visible = affected.filter((file) => !isUnsafeText(file.path));
  const hidden = affected.length - visible.length;
  const tests = visible.filter((file) => file.test);
  const others = visible.filter((file) => !file.test);

  // 테스트가 아닌 파일만 묶음으로 나눈다. cursor 는 묶음의 첫 번호다. 테스트는 어느 묶음에나 같이 싣는다
  const offset = cursor < others.length ? cursor : 0;
  const end = offset + maxFiles;
  const nextCursor = end < others.length ? end : null;
  const shown = new Set([...others.slice(offset, end), ...tests.slice(0, maxTests)]);
  const isCut = nextCursor !== null || tests.length > maxTests;

  // 이미 영향 목록에 든 파일은, 그 안의 import 를 못 풀었어도 목록에서 빠질 일이 없다
  const reached = new Set([...starts, ...affected.map((file) => file.path)]);
  const unresolved = scanned.unresolved.filter((item) => !reached.has(item.from));
  const reasons = listReasons({ scanned, changedPaths, starts, skipped, unresolved, hidden });

  return {
    changed: changedPaths.length,
    tracked: starts.size,
    skipped,
    hops: countHops(visible),
    total: visible.length,
    tests: tests.length,
    testsShown: Math.min(tests.length, maxTests),
    files: visible.filter((file) => shown.has(file)),
    others: others.length,
    hidden,
    coverage: getCoverage(reasons, isCut),
    reasons,
    offset,
    cursor: nextCursor,
    unresolved: unresolved.slice(0, maxUnresolved),
    unresolvedCount: unresolved.length,
    scanned: scanned.codeFiles.length,
    edges: scanned.edges,
    tsVersion: ts.version,
  };
}

module.exports = { findImpact };
