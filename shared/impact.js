#!/usr/bin/env node
// 일꾼 Claude 가 승인 없이 아무 파일이나 덮지 못하게, 출력 파일은 인자가 아닌 환경변수로만 받는다
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { builtinModules } = require("module");

function loadTypescript() {
  try {
    return require("typescript");
  } catch {
    return null;
  }
}

const ts = loadTypescript();
// ponytail: matchFiles 는 내부 API 다. typescript 가 이 함수를 빼면 종료 코드 2(미지원)로 꺼진다
const isSupported = Boolean(ts) && ["preProcessFile", "resolveModuleName", "matchFiles"].every((name) => typeof ts[name] === "function");

const CODE_FILE = /\.[cm]?[jt]sx?$/;
const TYPESCRIPT_FILE = /\.[cm]?tsx?$/;
const DECLARATION_FILE = /\.d\.[cm]?ts$/;
const DOCUMENT_FILE = /\.(md|txt)$/i;
const CONFIG_FILE = /(^|\/)(tsconfig[^/]*\.json|jsconfig\.json|package\.json)$/;
const UNPARSED_FILE = /\.(vue|svelte|astro|mdx)$/;
const NODE_MODULES_DIR = /(^|\/)node_modules\//;
const SOURCE_DIR = /(^|\/)src\//;
const TEST_FILE = /(\.(test|spec|cy|e2e)|_test)\.[cm]?[jt]sx?$/;
const TEST_DIR = /(^|\/)(tests?|spec)\//;
const JEST_TEST_DIR = /(^|\/)__tests__\//;
const TEST_HELPER_DIR = /(^|\/)(fixtures?|helpers?|mocks?|__mocks__|utils?|support)\//;

const LITERAL_IMPORT = /(?<![\w$])(?:import|require)\s*\(\s*["']([^"'\n]+)["']\s*[),]|\bexport\s+(?:type\s+)?\*\s+as\s+[\w$]+\s+from\s*["']([^"'\n]+)["']/g;
const COMPUTED_IMPORT = /(?<![\w$])(?:import|require)\s*\(\s*(?:[^"'`\s)]|`[^`]*\$\{|(["'])[^"'\n]*\1\s*[^\s),])/;
const BULK_IMPORT = /import\.meta\.glob\s*\(|require\.context\s*\(|createRequire\s*\(/;
const IMPORT_OR_EXPORT = /\b(import|export)\b/;
const DECLARE_GLOBAL = /\bdeclare\s+global\b/;
const QUERY_AFTER_PATH = /\?.*$/;
const RELATIVE_PATH = /^\.\.?(\/|$)/;
const LOCAL_DEPENDENCY = /^(file|link|workspace|portal):/;
// 저장소의 글이 프롬프트의 절 제목, 코드 울타리, 코멘트 표식을 흉내 내지 못하게 막는다
const UNSAFE_TEXT = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069`]|<!--|^.{201}/s;

const MAX_GIT_OUTPUT_BYTES = 1024 * 1024 * 1024;
const MAX_CONFIG_BYTES = 1024 * 1024;
const EMPTY_FILES_ERROR = 18002;
const NO_INPUTS_ERROR = 18003;
const HARMLESS_CONFIG_ERRORS = [EMPTY_FILES_ERROR, NO_INPUTS_ERROR];
const DEPENDENCY_FIELDS = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"];

const EXTERNAL = { kind: "external" };
const MISSING = { kind: "missing" };

const GRAPH_MAX_FILES = 20000;
const GRAPH_MAX_EDGES = 200000;
const COVERAGE_LABEL = { complete: "빠진 것 없음", truncated: "목록 잘림", partial: "빠졌을 수 있음" };

const EXIT_OK = 0;
const EXIT_FAILED = 1;
const EXIT_UNSUPPORTED = 2;

function cacheResults(makeResult) {
  const results = new Map();
  return (key) => {
    if (!results.has(key)) {
      results.set(key, makeResult(key));
    }
    return results.get(key);
  };
}

function getRelativePath(root, file) {
  return path.relative(root, file).split(path.sep).join("/");
}

function isInsidePath(relativePath) {
  return relativePath !== "" && relativePath !== ".." && !relativePath.startsWith("../") && !path.isAbsolute(relativePath);
}

function isTest(file) {
  if (TEST_FILE.test(file)) {
    return true;
  }
  if (TEST_HELPER_DIR.test(file)) {
    return false;
  }
  return JEST_TEST_DIR.test(file) || (TEST_DIR.test(file) && !SOURCE_DIR.test(file));
}

function listFiles(root) {
  const output = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: root, maxBuffer: MAX_GIT_OUTPUT_BYTES });
  return new Set(output.toString().split("\0").filter((file) => {
    if (file === "" || NODE_MODULES_DIR.test(file)) {
      return false;
    }
    const stat = fs.lstatSync(path.join(root, file), { throwIfNoEntry: false });
    return Boolean(stat) && stat.isFile();
  }));
}

// ts.sys 는 심볼릭 링크를 따라 저장소 밖 파일까지 읽으므로 컴파일러에 그대로 넘기지 않는다
function makeSafeHost(root) {
  const isInsideDir = cacheResults((dir) => {
    try {
      const realDir = fs.realpathSync(dir);
      return realDir === root || isInsidePath(getRelativePath(root, realDir));
    } catch {
      return false;
    }
  });

  function isSafeFile(file) {
    const stat = fs.lstatSync(file, { throwIfNoEntry: false });
    return Boolean(stat) && stat.isFile() && stat.size <= MAX_CONFIG_BYTES && isInsideDir(path.dirname(file));
  }

  function listEntries(dir) {
    const folder = dir || root;
    if (!isInsideDir(folder)) {
      return { files: [], directories: [] };
    }
    const entries = fs.readdirSync(folder, { withFileTypes: true });
    return {
      files: entries.filter((entry) => entry.isFile()).map((entry) => entry.name),
      directories: entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name),
    };
  }

  return {
    useCaseSensitiveFileNames: ts.sys.useCaseSensitiveFileNames,
    getCurrentDirectory: () => root,
    fileExists: isSafeFile,
    readFile: (file) => (isSafeFile(file) ? fs.readFileSync(file, "utf8") : undefined),
    directoryExists: (dir) => isInsideDir(dir) && fs.statSync(dir).isDirectory(),
    realpath: (file) => ts.sys.realpath(file),
    readDirectory: (dir, extensions, excludes, includes, depth) =>
      ts.matchFiles(dir, extensions, excludes, includes, ts.sys.useCaseSensitiveFileNames, root, depth, listEntries, (name) => name),
  };
}

function makeModuleLookup(root, options) {
  return { options, cache: ts.createModuleResolutionCache(root, (name) => name, options) };
}

function makeConfig(root, dir, options, files, references) {
  return {
    dir,
    options,
    files: new Set(files),
    references,
    lookup: makeModuleLookup(root, options),
    implementationLookup: makeModuleLookup(root, { ...options, allowJs: true, noDtsResolution: true }),
  };
}

function makeConfigReader(root, files, host) {
  const brokenConfigs = new Set();
  const defaultConfig = makeConfig(root, root, { allowJs: true, moduleResolution: ts.ModuleResolutionKind.Bundler }, [], []);

  const readConfig = cacheResults((file) => {
    const raw = ts.readConfigFile(file, host.readFile);
    const parsed = ts.parseJsonConfigFileContent(raw.config || {}, host, path.dirname(file), undefined, file);
    if ([raw.error, ...parsed.errors].some((error) => error && !HARMLESS_CONFIG_ERRORS.includes(error.code))) {
      brokenConfigs.add(file);
    }
    const references = (parsed.projectReferences || []).map((reference) => ts.resolveProjectReferencePath(reference));
    return makeConfig(root, path.dirname(file), parsed.options, parsed.fileNames, references);
  });

  const getNearestConfig = cacheResults((dir) => {
    const configFile = ["tsconfig.json", "jsconfig.json"].map((name) => path.posix.join(dir, name)).find((file) => files.has(file));
    if (configFile) {
      return readConfig(path.join(root, configFile));
    }
    if (dir === ".") {
      return defaultConfig;
    }
    return getNearestConfig(path.posix.dirname(dir));
  });

  function getConfig(file) {
    const nearest = getNearestConfig(path.posix.dirname(file));
    const referenced = nearest.references.map(readConfig);
    const owner = [nearest, ...referenced].find((config) => config.files.has(path.join(root, file)));
    if (owner) {
      return owner;
    }
    if (nearest.options.paths) {
      return nearest;
    }
    return referenced.find((config) => config.options.paths && config.dir === nearest.dir) || nearest;
  }

  return { getConfig, brokenConfigs };
}

function readPackageJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) || {};
  } catch {
    return {};
  }
}

function makePackageReader(root, files) {
  const packageFiles = [...files].filter((file) => path.posix.basename(file) === "package.json");
  const packages = new Map(packageFiles.map((file) => [file, readPackageJson(path.join(root, file))]));
  const workspaceNames = new Set([...packages.values()].map((packageJson) => packageJson.name).filter(Boolean));

  const getDependencies = cacheResults((dir) => {
    const names = new Set(dir === "." ? [] : getDependencies(path.posix.dirname(dir)));
    const packageJson = packages.get(path.posix.join(dir, "package.json")) || {};
    for (const [name, version] of DEPENDENCY_FIELDS.flatMap((field) => Object.entries(Object(packageJson[field])))) {
      if (LOCAL_DEPENDENCY.test(String(version))) {
        names.delete(name);
      } else {
        names.add(name);
      }
    }
    return names;
  });

  return { workspaceNames, getDependencies };
}

function findListedFile(repo, absolutePaths) {
  const listed = absolutePaths.map((file) => getRelativePath(repo.root, file)).find((file) => repo.files.has(file));
  return listed ? { kind: "file", path: listed } : MISSING;
}

function getModuleTarget(repo, resolvedModule) {
  const file = getRelativePath(repo.root, fs.realpathSync(resolvedModule.resolvedFileName));
  if (!isInsidePath(file)) {
    return MISSING;
  }
  if (NODE_MODULES_DIR.test(file)) {
    return EXTERNAL;
  }
  return repo.files.has(file) ? { kind: "file", path: file } : MISSING;
}

function findModule(repo, spec, file, lookup) {
  return ts.resolveModuleName(spec, path.join(repo.root, file), lookup.options, repo.host, lookup.cache).resolvedModule;
}

function resolveWithCompiler(repo, spec, file, config) {
  const resolvedModule = findModule(repo, spec, file, config.lookup);
  if (!resolvedModule) {
    return [];
  }
  const targets = [getModuleTarget(repo, resolvedModule)];
  if (DECLARATION_FILE.test(resolvedModule.resolvedFileName)) {
    const implementation = findModule(repo, spec, file, config.implementationLookup);
    const target = implementation ? getModuleTarget(repo, implementation) : MISSING;
    if (target.kind === "file") {
      targets.push(target);
    }
  }
  return targets;
}

function findStarText(spec, pattern) {
  const [head, tail] = pattern.split("*");
  if (tail === undefined) {
    return spec === head ? "" : null;
  }
  const isMatch = spec.length >= head.length + tail.length && spec.startsWith(head) && spec.endsWith(tail);
  return isMatch ? spec.slice(head.length, spec.length - tail.length) : null;
}

function findAliasPaths(repo, spec, options) {
  const base = options.pathsBasePath || options.baseUrl || repo.root;
  let aliasPaths = null;
  for (const [pattern, values] of Object.entries(options.paths || {})) {
    const starText = findStarText(spec, pattern);
    if (starText !== null) {
      aliasPaths = (aliasPaths || []).concat(values.map((value) => path.resolve(base, value.replace("*", starText))));
    }
  }
  return aliasPaths;
}

function getPackageName(spec) {
  const partCount = spec.startsWith("@") ? 2 : 1;
  return spec.split("/").slice(0, partCount).join("/");
}

function resolveByName(repo, spec, file, options) {
  const dir = path.posix.dirname(file);
  if (RELATIVE_PATH.test(spec) || path.isAbsolute(spec)) {
    return findListedFile(repo, [path.resolve(repo.root, dir, spec)]);
  }
  const aliasPaths = findAliasPaths(repo, spec, options);
  if (aliasPaths) {
    return findListedFile(repo, aliasPaths);
  }
  const packageName = getPackageName(spec);
  if (repo.workspaceNames.has(packageName)) {
    return MISSING;
  }
  const isExternal = spec.startsWith("node:") || builtinModules.includes(spec) || repo.getDependencies(dir).has(packageName);
  return isExternal ? EXTERNAL : MISSING;
}

function resolveImport(repo, rawSpec, file, config) {
  const spec = rawSpec.replace(QUERY_AFTER_PATH, "");
  const targets = resolveWithCompiler(repo, spec, file, config);
  return targets.length > 0 ? targets : [resolveByName(repo, spec, file, config.options)];
}

function listImports(repo, file, text) {
  const { importedFiles, referencedFiles } = ts.preProcessFile(text, true, true);
  const config = repo.getConfig(file);
  const literalSpecs = [...text.matchAll(LITERAL_IMPORT)].map((match) => match[1] || match[2]);
  const specs = new Set([...importedFiles.map((imported) => imported.fileName), ...literalSpecs].filter(Boolean));
  const imports = [...specs].flatMap((spec) => resolveImport(repo, spec, file, config).map((target) => ({ spec, target })));
  const references = referencedFiles.map((reference) => ({
    spec: reference.fileName,
    target: findListedFile(repo, [path.resolve(repo.root, path.posix.dirname(file), reference.fileName)]),
  }));
  return [...imports, ...references];
}

function hasGlobalDeclaration(file, text) {
  return DECLARATION_FILE.test(file) || DECLARE_GLOBAL.test(text) || (TYPESCRIPT_FILE.test(file) && !IMPORT_OR_EXPORT.test(text));
}

function scanImports(folder) {
  if (!isSupported) {
    return null;
  }
  const root = fs.realpathSync(folder);
  const files = listFiles(root);
  const codeFiles = [...files].filter((file) => CODE_FILE.test(file));
  if (codeFiles.length === 0) {
    return null;
  }

  const host = makeSafeHost(root);
  const { getConfig, brokenConfigs } = makeConfigReader(root, files, host);
  const { workspaceNames, getDependencies } = makePackageReader(root, files);
  const repo = { root, files, host, getConfig, workspaceNames, getDependencies };

  const importers = new Map();
  const globalFiles = new Set();
  const unresolved = [];
  let edges = 0;
  for (const file of codeFiles) {
    const text = fs.readFileSync(path.join(root, file), "utf8");
    for (const { spec, target } of listImports(repo, file, text)) {
      if (target.kind === "missing") {
        unresolved.push({ from: file, spec });
      } else if (target.kind === "file" && target.path !== file) {
        if (!importers.has(target.path)) {
          importers.set(target.path, new Set());
        }
        importers.get(target.path).add(file);
        edges += 1;
      }
    }
    if (COMPUTED_IMPORT.test(text) || BULK_IMPORT.test(text)) {
      unresolved.push({ from: file, spec: "(동적)" });
    }
    if (hasGlobalDeclaration(file, text)) {
      globalFiles.add(file);
    }
  }
  return { root, files, codeFiles, importers, globalFiles, unresolved, edges, brokenConfigs };
}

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
    const file = getRelativePath(scanned.root, path.resolve(scanned.root, changedPath));
    const reason = getSkipReason(scanned, file);
    if (reason === "") {
      starts.add(file);
    } else {
      skipped.push({ path: changedPath, reason });
    }
  }
  return { starts, skipped };
}

function listAffectedFiles(importers, starts) {
  const seen = new Set(starts);
  const affected = [];
  let current = [...starts];
  for (let hop = 1; current.length > 0; hop += 1) {
    const next = new Set(current.flatMap((file) => [...(importers.get(file) || [])]));
    current = [...next].filter((file) => !seen.has(file)).sort();
    current.forEach((file) => seen.add(file));
    affected.push(...current.map((file) => ({ path: file, hop, test: isTest(file) })));
  }
  return affected;
}

function countHops(files) {
  const rows = new Map();
  let total = 0;
  for (const file of files) {
    const row = rows.get(file.hop) || { hop: file.hop, files: 0, tests: 0, total: 0 };
    total += 1;
    row.files += 1;
    row.tests += file.test ? 1 : 0;
    row.total = total;
    rows.set(file.hop, row);
  }
  return [...rows.values()];
}

function countUnparsedFiles(files) {
  return [...files].filter((file) => UNPARSED_FILE.test(file)).length;
}

function listReasons({ scanned, changedPaths, starts, skipped, unresolved, hidden }) {
  const countSkipped = (reason) => skipped.filter((item) => item.reason === reason).length;
  const skippedExceptDocs = skipped.length - countSkipped("doc");
  const notCodeCount = [...starts].filter((file) => !CODE_FILE.test(file)).length;
  const globalCount = [...starts].filter((file) => scanned.globalFiles.has(file)).length;
  const unparsedCount = countUnparsedFiles(scanned.files);

  const reasons = [];
  if (skippedExceptDocs > 0) {
    reasons.push(`바뀐 파일 ${skippedExceptDocs}개는 추적하지 못했다(저장소 밖 ${countSkipped("outside")}, 지워졌거나 목록에 없음 ${countSkipped("untracked")}, JS/TS 가 아니고 import 하는 파일도 없음 ${countSkipped("unsupported")})`);
  }
  if (notCodeCount > 0) {
    reasons.push(`JS/TS 가 아닌 바뀐 파일 ${notCodeCount}개는 import 로 이어진 곳만 따라갔다`);
  }
  if (globalCount > 0) {
    reasons.push(`바뀐 파일 ${globalCount}개의 전역 선언(.d.ts, declare global, import/export 없는 .ts)은 import 없이도 쓰인다`);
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
    reasons.push(`이름에 제어 문자나 백틱이 들었거나 이름이 200자를 넘는 파일 ${hidden}개는 싣지 않았다`);
  }
  return reasons;
}

function getCoverage(reasons, isCut) {
  if (reasons.length > 0) {
    return "partial";
  }
  return isCut ? "truncated" : "complete";
}

function findImpact(folder, paths, { cursor = 0, maxFiles = 200, maxTests = 200, maxUnresolved = 20 } = {}) {
  const scanned = scanImports(folder);
  if (!scanned) {
    return null;
  }
  const changedPaths = [...new Set(paths)];
  const { starts, skipped } = splitChangedPaths(scanned, changedPaths);
  const affected = listAffectedFiles(scanned.importers, starts);

  const visible = affected.filter((file) => !UNSAFE_TEXT.test(file.path));
  const hidden = affected.length - visible.length;
  const others = visible.filter((file) => !file.test);
  const tests = visible.filter((file) => file.test);

  const offset = cursor < others.length ? cursor : 0;
  const nextCursor = offset + maxFiles < others.length ? offset + maxFiles : null;
  const shown = new Set([...others.slice(offset, offset + maxFiles), ...tests.slice(0, maxTests)]);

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
    coverage: getCoverage(reasons, nextCursor !== null || tests.length > maxTests),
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

function listUnresolvedLines(result) {
  const lines = result.unresolved.map((item) => {
    const from = UNSAFE_TEXT.test(item.from) ? "(이름을 싣지 않은 파일)" : item.from;
    const spec = UNSAFE_TEXT.test(item.spec) ? "(싣지 않은 문자열)" : JSON.stringify(item.spec);
    return `- ${from} → ${spec}`;
  });
  const cutCount = result.unresolvedCount - result.unresolved.length;
  if (cutCount > 0) {
    lines.push(`- 그 밖에 ${cutCount}건`);
  }
  return lines;
}

function formatImpact(result) {
  const lines = [
    `바뀐 파일 ${result.changed}개 중 추적한 것 ${result.tracked}개 → 영향 ${result.total}개 (테스트 ${result.tests}개) · ${result.hops.length}단계 · ${COVERAGE_LABEL[result.coverage]}`,
    `상태: ${result.coverage}`,
  ];
  if (result.reasons.length > 0) {
    lines.push(`빠진 파일이 있을 수 있다: ${result.reasons.join(", ")}.`);
  }
  if (result.cursor !== null || result.offset > 0) {
    const shownCount = result.files.filter((file) => !file.test).length;
    const next = result.cursor === null ? "마지막 묶음이다" : `다음 묶음: --cursor ${result.cursor}`;
    lines.push(`테스트가 아닌 파일 ${result.others}개 중 ${result.offset + 1}~${result.offset + shownCount}번째만 실었다(테스트는 따로 싣는다). ${next}`);
  }
  if (result.testsShown < result.tests) {
    lines.push(`테스트 ${result.tests}개 중 가까운 ${result.testsShown}개만 실었다. 나머지는 싣지 않는다.`);
  }
  if (result.hops.length > 0) {
    lines.push("| 홉 | 파일 | 테스트 | 누적 |", "| --- | --- | --- | --- |");
    lines.push(...result.hops.map((row) => `| ${row.hop} | ${row.files} | ${row.tests} | ${row.total} |`));
    lines.push(...result.files.map((file) => `- ${file.hop}홉 ${file.path}${file.test ? " (테스트)" : ""}`));
  }
  if (result.unresolvedCount > 0) {
    lines.push("못 찾은 길:", ...listUnresolvedLines(result));
  }
  lines.push("테스트 표시는 파일 이름으로 고른 것이다. import 로 이어지지 않는 연결(문자열 경로, 설정 파일, 다른 언어)은 이 목록에 없다.");
  lines.push(`훑은 파일 ${result.scanned}개, 간선 ${result.edges}개, typescript ${result.tsVersion}`);
  return lines.join("\n") + "\n";
}

function makeImpactJson(result) {
  return {
    version: 1,
    changed: result.changed,
    tracked: result.tracked,
    total: result.total,
    tests: result.tests,
    hops: result.hops,
    files: result.files,
    coverage: result.coverage,
    reasons: result.reasons,
    unresolved: result.unresolved.filter((item) => !UNSAFE_TEXT.test(item.from) && !UNSAFE_TEXT.test(item.spec)),
    unresolvedCount: result.unresolvedCount,
  };
}

function makeImportGraph(folder, { maxFiles = GRAPH_MAX_FILES, maxEdges = GRAPH_MAX_EDGES } = {}) {
  const scanned = scanImports(folder);
  if (!scanned) {
    return null;
  }
  const { importers, edges } = scanned;
  const listed = [...new Set([...scanned.codeFiles, ...importers.keys()])];
  const files = listed.filter((file) => !UNSAFE_TEXT.test(file)).sort();
  const counts = { scanned: scanned.codeFiles.length, edges, tsVersion: ts.version };
  if (files.length > maxFiles || edges > maxEdges) {
    return { version: 1, tooLarge: true, ...counts };
  }

  const numbers = new Map(files.map((file, number) => [file, number]));
  const listNumbers = (names) => [...names].filter((name) => numbers.has(name)).map((name) => numbers.get(name)).sort((left, right) => left - right);
  const unresolvedCounts = new Map();
  for (const { from } of scanned.unresolved) {
    unresolvedCounts.set(from, (unresolvedCounts.get(from) || 0) + 1);
  }
  return {
    version: 1,
    files,
    importers: files.map((file) => listNumbers(importers.get(file) || [])),
    tests: listNumbers(files.filter(isTest)),
    ambient: listNumbers(scanned.globalFiles),
    unresolved: listNumbers(unresolvedCounts.keys()).map((number) => [number, unresolvedCounts.get(files[number])]),
    hidden: listed.length - files.length,
    brokenConfigs: scanned.brokenConfigs.size,
    unparsed: countUnparsedFiles(scanned.files),
    ...counts,
  };
}

function printError(title, error) {
  console.error(`${title}: ${error.message}`.split("\n")[0]);
}

function writeJson(result, file) {
  try {
    fs.writeFileSync(file, JSON.stringify(makeImpactJson(result), null, 2) + "\n");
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
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--") {
      input.paths.push(...argv.slice(index + 1));
      break;
    }
    if (argument === "--stdin0") {
      input.hasStdin = true;
    } else if (argument === "--cursor" && /^\d+$/.test(argv[index + 1] || "")) {
      index += 1;
      input.cursor = Number(argv[index]);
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
    paths.push(...fs.readFileSync(0, "utf8").split("\0").filter(Boolean));
  }
  const isImpactAsked = hasStdin || paths.length > 0;
  if (process.env.IMPACT_GRAPH_FILE && !isImpactAsked) {
    return writeGraph(process.env.IMPACT_GRAPH_FILE);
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
  if (isImpactAsked) {
    process.stdout.write(formatImpact(result));
    if (process.env.IMPACT_JSON_FILE) {
      writeJson(result, process.env.IMPACT_JSON_FILE);
    }
  }
  return EXIT_OK;
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

module.exports = { findImpact, formatImpact, makeImportGraph };
