#!/usr/bin/env node
// 일꾼 Claude 가 승인 없이 아무 파일이나 덮지 못하게, 출력 파일은 인자가 아닌 환경변수로만 받는다
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { builtinModules } = require("module");

let ts = null;
try {
  ts = require("typescript");
} catch {}
// ponytail: matchFiles 는 내부 API 다. typescript 가 이 함수를 빼면 종료 코드 2(미지원)로 꺼진다
const supported = Boolean(ts) && ["preProcessFile", "resolveModuleName", "matchFiles"].every((name) => typeof ts[name] === "function");

const CODE = /\.[cm]?[jt]sx?$/;
const DECLARATION = /\.d\.[cm]?ts$/;
const UNPARSED = /\.(vue|svelte|astro|mdx)$/;
const TEST_NAME = /(\.(test|spec|cy|e2e)|_test)\.[cm]?[jt]sx?$/;
const TEST_DIR = /(^|\/)(tests?|spec)\//;
const TEST_HELPER_DIR = /(^|\/)(fixtures?|helpers?|mocks?|__mocks__|utils?|support)\//;
const isTest = (file) => TEST_NAME.test(file) || (!TEST_HELPER_DIR.test(file)
  && (/(^|\/)__tests__\//.test(file) || (TEST_DIR.test(file) && !/(^|\/)src\//.test(file))));
const CONFIG = /(^|\/)(tsconfig[^/]*\.json|jsconfig\.json|package\.json)$/;
// 저장소의 글이 프롬프트의 절 제목, 코드 울타리, 코멘트 표식을 흉내 내지 못하게 막는다
const UNSAFE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069`]|<!--|^.{201}/s;
const DYNAMIC = /(?<![\w$])(?:import|require)\s*\(\s*(?:[^"'`\s)]|`[^`]*\$\{|(["'])[^"'\n]*\1\s*[^\s),])|import\.meta\.glob\s*\(|require\.context\s*\(|createRequire\s*\(/;
const LITERAL = /(?<![\w$])(?:import|require)\s*\(\s*["']([^"'\n]+)["']\s*[),]|\bexport\s+(?:type\s+)?\*\s+as\s+[\w$]+\s+from\s*["']([^"'\n]+)["']/g;
const SCRIPT_TS = /\.[cm]?tsx?$/;
const MODULE_WORD = /\b(import|export)\b/;
const DECLARE_GLOBAL = /\bdeclare\s+global\b/;
const LOCAL_DEPENDENCY = /^(file|link|workspace|portal):/;
const MAX_CONFIG_BYTES = 1 << 20;
const HARMLESS_CONFIG_ERRORS = [18002, 18003];
const DEPENDENCY_FIELDS = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"];

function scan(root) {
  if (!supported) {
    return null;
  }
  root = fs.realpathSync(root);
  const relOf = (file) => path.relative(root, file).split(path.sep).join("/");
  const inside = (rel) => rel !== "" && !rel.startsWith("../") && rel !== ".." && !path.isAbsolute(rel);

  const listed = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { cwd: root, maxBuffer: 1 << 30 }).toString().split("\0");
  const all = new Set(listed.filter((file) => {
    if (!file || /(^|\/)node_modules\//.test(file)) {
      return false;
    }
    const stat = fs.lstatSync(path.join(root, file), { throwIfNoEntry: false });
    return Boolean(stat) && stat.isFile();
  }));
  const code = [...all].filter((file) => CODE.test(file));
  if (code.length === 0) {
    return null;
  }

  // ts.sys 는 심볼릭 링크를 따라 저장소 밖 파일까지 읽으므로 컴파일러에 그대로 넘기지 않는다
  const insideDirs = new Map();
  function insideDir(dir) {
    if (!insideDirs.has(dir)) {
      let real = null;
      try {
        real = fs.realpathSync(dir);
      } catch {}
      insideDirs.set(dir, real !== null && (real === root || inside(relOf(real))));
    }
    return insideDirs.get(dir);
  }
  function plainFile(file) {
    const stat = fs.lstatSync(file, { throwIfNoEntry: false });
    return Boolean(stat) && stat.isFile() && stat.size <= MAX_CONFIG_BYTES && insideDir(path.dirname(file));
  }
  function entries(dir) {
    const found = { files: [], directories: [] };
    if (insideDir(dir || root)) {
      for (const entry of fs.readdirSync(dir || root, { withFileTypes: true })) {
        if (entry.isFile()) {
          found.files.push(entry.name);
        } else if (entry.isDirectory()) {
          found.directories.push(entry.name);
        }
      }
    }
    return found;
  }
  const host = {
    useCaseSensitiveFileNames: ts.sys.useCaseSensitiveFileNames,
    getCurrentDirectory: () => root,
    fileExists: plainFile,
    readFile: (file) => (plainFile(file) ? fs.readFileSync(file, "utf8") : undefined),
    directoryExists: (dir) => insideDir(dir) && fs.statSync(dir).isDirectory(),
    realpath: (file) => ts.sys.realpath(file),
    readDirectory: (dir, extensions, excludes, includes, depth) =>
      ts.matchFiles(dir, extensions, excludes, includes, ts.sys.useCaseSensitiveFileNames, root, depth, entries, (name) => name),
  };

  const brokenConfigs = new Set();
  const configs = new Map();
  function withCache(options, dir) {
    const implOptions = { ...options, allowJs: true, noDtsResolution: true };
    return { options, implOptions, dir, files: new Set(), refs: [],
      cache: ts.createModuleResolutionCache(root, (name) => name, options),
      implCache: ts.createModuleResolutionCache(root, (name) => name, implOptions) };
  }
  const fallback = withCache({ allowJs: true, moduleResolution: ts.ModuleResolutionKind.Bundler }, root);
  function loadConfig(file) {
    if (!configs.has(file)) {
      const raw = ts.readConfigFile(file, host.readFile);
      const parsed = ts.parseJsonConfigFileContent(raw.config || {}, host, path.dirname(file), undefined, file);
      if ([raw.error, ...parsed.errors].some((error) => error && !HARMLESS_CONFIG_ERRORS.includes(error.code))) {
        brokenConfigs.add(file);
      }
      const config = withCache(parsed.options, path.dirname(file));
      config.files = new Set(parsed.fileNames);
      config.refs = (parsed.projectReferences || []).map((ref) => ts.resolveProjectReferencePath(ref));
      configs.set(file, config);
    }
    return configs.get(file);
  }
  const nearest = new Map();
  function nearestConfig(dir) {
    if (!nearest.has(dir)) {
      const name = ["tsconfig.json", "jsconfig.json"].map((base) => path.posix.join(dir, base)).find((file) => all.has(file));
      nearest.set(dir, name ? loadConfig(path.join(root, name)) : dir === "." ? fallback : nearestConfig(path.posix.dirname(dir)));
    }
    return nearest.get(dir);
  }
  function configOf(file) {
    const base = nearestConfig(path.posix.dirname(file));
    if (base.refs.length === 0) {
      return base;
    }
    const refs = base.refs.map(loadConfig);
    const absolute = path.join(root, file);
    return [base, ...refs].find((config) => config.files.has(absolute))
      || (!base.options.paths && refs.find((config) => config.options.paths && config.dir === base.dir))
      || base;
  }

  const packages = new Map();
  for (const file of all) {
    if (path.posix.basename(file) === "package.json") {
      let json = {};
      try {
        json = JSON.parse(fs.readFileSync(path.join(root, file), "utf8")) || {};
      } catch {}
      packages.set(file, json);
    }
  }
  const workspaceNames = new Set([...packages.values()].map((json) => json.name).filter(Boolean));
  const dependencies = new Map();
  function dependenciesOf(dir) {
    if (!dependencies.has(dir)) {
      const names = new Set(dir === "." ? [] : dependenciesOf(path.posix.dirname(dir)));
      const json = packages.get(path.posix.join(dir, "package.json")) || {};
      for (const field of DEPENDENCY_FIELDS) {
        for (const [name, value] of Object.entries(Object(json[field]))) {
          if (LOCAL_DEPENDENCY.test(String(value))) {
            names.delete(name);
          } else {
            names.add(name);
          }
        }
      }
      dependencies.set(dir, names);
    }
    return dependencies.get(dir);
  }

  function aliasTargets(spec, options) {
    const base = options.pathsBasePath || options.baseUrl || root;
    let targets = null;
    for (const [pattern, values] of Object.entries(options.paths || {})) {
      const [head, tail] = pattern.split("*");
      const matches = tail === undefined
        ? spec === head
        : spec.length >= head.length + tail.length && spec.startsWith(head) && spec.endsWith(tail);
      if (matches) {
        const star = tail === undefined ? "" : spec.slice(head.length, spec.length - tail.length);
        targets = (targets || []).concat(values.map((value) => path.resolve(base, value.replace("*", star))));
      }
    }
    return targets;
  }

  function listedTarget(resolved) {
    const rel = relOf(fs.realpathSync(resolved.resolvedFileName));
    if (!inside(rel)) {
      return undefined;
    }
    if (/(^|\/)node_modules\//.test(rel)) {
      return null;
    }
    return all.has(rel) ? rel : undefined;
  }

  function resolve(rawSpec, file, config) {
    const spec = rawSpec.replace(/\?.*$/, "");
    const from = path.join(root, file);
    const resolved = ts.resolveModuleName(spec, from, config.options, host, config.cache).resolvedModule;
    if (resolved) {
      const targets = [listedTarget(resolved)];
      if (DECLARATION.test(resolved.resolvedFileName)) {
        const implementation = ts.resolveModuleName(spec, from, config.implOptions, host, config.implCache).resolvedModule;
        if (implementation && listedTarget(implementation)) {
          targets.push(listedTarget(implementation));
        }
      }
      return targets;
    }
    const relative = /^\.\.?(\/|$)/.test(spec) || path.isAbsolute(spec);
    const targets = relative ? [path.resolve(root, path.posix.dirname(file), spec)] : aliasTargets(spec, config.options);
    if (targets) {
      return [targets.map(relOf).find((rel) => all.has(rel))];
    }
    const name = spec.split("/").slice(0, spec.startsWith("@") ? 2 : 1).join("/");
    if (workspaceNames.has(name)) {
      return [undefined];
    }
    const external = spec.startsWith("node:") || builtinModules.includes(spec) || dependenciesOf(path.posix.dirname(file)).has(name);
    return [external ? null : undefined];
  }

  const importers = new Map();
  const ambient = new Set();
  const unresolvedAll = [];
  let edges = 0;
  for (const file of code) {
    const text = fs.readFileSync(path.join(root, file), "utf8");
    const info = ts.preProcessFile(text, true, true);
    const config = configOf(file);
    const specs = new Set(info.importedFiles.map(({ fileName }) => fileName));
    for (const match of text.matchAll(LITERAL)) {
      specs.add(match[1] || match[2]);
    }
    const targets = [];
    for (const spec of specs) {
      targets.push(...(spec ? resolve(spec, file, config) : [""]).map((target) => [spec, target]));
    }
    for (const { fileName } of info.referencedFiles) {
      const rel = relOf(path.resolve(root, path.posix.dirname(file), fileName));
      targets.push([fileName, all.has(rel) ? rel : undefined]);
    }
    for (const [spec, target] of targets) {
      if (target === undefined) {
        unresolvedAll.push({ from: file, spec });
      } else if (target && target !== file) {
        if (!importers.has(target)) {
          importers.set(target, new Set());
        }
        importers.get(target).add(file);
        edges += 1;
      }
    }
    if (DYNAMIC.test(text)) {
      unresolvedAll.push({ from: file, spec: "(동적)" });
    }
    if (DECLARATION.test(file) || DECLARE_GLOBAL.test(text) || (SCRIPT_TS.test(file) && !MODULE_WORD.test(text))) {
      ambient.add(file);
    }
  }
  return { root, relOf, inside, all, code, importers, ambient, unresolvedAll, edges, brokenConfigs };
}

function impact(root, paths, { cursor = 0, maxFiles = 200, maxTests = 200, maxUnresolved = 20 } = {}) {
  const scanned = scan(root);
  if (!scanned) {
    return null;
  }
  const { relOf, inside, all, code, importers, ambient, unresolvedAll, edges, brokenConfigs } = scanned;
  root = scanned.root;

  const skipped = [];
  const starts = new Set();
  for (const input of new Set(paths)) {
    const rel = relOf(path.resolve(root, input));
    if (!inside(rel)) {
      skipped.push({ path: input, reason: "outside" });
    } else if (!all.has(rel)) {
      skipped.push({ path: input, reason: "untracked" });
    } else if (!CODE.test(rel) && !importers.has(rel)) {
      skipped.push({ path: input, reason: /\.(md|txt)$/i.test(rel) ? "doc" : "unsupported" });
    } else {
      starts.add(rel);
    }
  }
  const changed = new Set(paths).size;

  const seen = new Set(starts);
  const found = [];
  let front = [...starts];
  for (let hop = 1; front.length > 0; hop += 1) {
    const next = new Set();
    for (const file of front) {
      for (const importer of importers.get(file) || []) {
        if (!seen.has(importer)) {
          seen.add(importer);
          next.add(importer);
        }
      }
    }
    front = [...next].sort();
    found.push(...front.map((file) => ({ path: file, hop, test: isTest(file) })));
  }
  const visible = found.filter((file) => !UNSAFE.test(file.path));
  const hidden = found.length - visible.length;
  const hops = [];
  for (const file of visible) {
    if (!hops[file.hop - 1]) {
      hops[file.hop - 1] = { hop: file.hop, files: 0, tests: 0, total: 0 };
    }
    hops[file.hop - 1].files += 1;
    hops[file.hop - 1].tests += file.test ? 1 : 0;
  }
  let total = 0;
  const filledHops = hops.filter(Boolean);
  for (const row of filledHops) {
    total += row.files;
    row.total = total;
  }

  const others = visible.filter((file) => !file.test);
  const tests = visible.filter((file) => file.test);
  if (cursor >= others.length) {
    cursor = 0;
  }
  const shown = new Set([...others.slice(cursor, cursor + maxFiles), ...tests.slice(0, maxTests)]);
  const nextCursor = cursor + maxFiles < others.length ? cursor + maxFiles : null;

  const unresolved = unresolvedAll.filter((item) => !seen.has(item.from));

  const reasons = [];
  const count = (reason) => skipped.filter((item) => item.reason === reason).length;
  if (skipped.length > count("doc")) {
    reasons.push(`바뀐 파일 ${skipped.length - count("doc")}개는 추적하지 못했다(저장소 밖 ${count("outside")}, 지워졌거나 목록에 없음 ${count("untracked")}, JS/TS 가 아니고 import 하는 파일도 없음 ${count("unsupported")})`);
  }
  const foreign = [...starts].filter((file) => !CODE.test(file)).length;
  if (foreign > 0) {
    reasons.push(`JS/TS 가 아닌 바뀐 파일 ${foreign}개는 import 로 이어진 곳만 따라갔다`);
  }
  const declarations = [...starts].filter((file) => ambient.has(file)).length;
  if (declarations > 0) {
    reasons.push(`바뀐 파일 ${declarations}개의 전역 선언(.d.ts, declare global, import/export 없는 .ts)은 import 없이도 쓰인다`);
  }
  if ([...new Set(paths)].some((input) => CONFIG.test(input))) {
    reasons.push("바뀐 파일에 import 해석 설정(tsconfig, jsconfig, package.json)이 있다");
  }
  if (brokenConfigs.size > 0) {
    reasons.push(`tsconfig ${brokenConfigs.size}개를 온전히 읽지 못했다`);
  }
  const unparsed = [...all].filter((file) => UNPARSED.test(file)).length;
  if (unparsed > 0) {
    reasons.push(`.vue .svelte .astro .mdx 파일 ${unparsed}개는 안의 import 를 읽지 못한다`);
  }
  if (unresolved.length > 0) {
    reasons.push(`풀지 못한 import ${unresolved.length}건`);
  }
  if (hidden > 0) {
    reasons.push(`이름에 제어 문자나 백틱이 들었거나 이름이 200자를 넘는 파일 ${hidden}개는 싣지 않았다`);
  }

  return {
    changed,
    tracked: starts.size,
    skipped,
    hops: filledHops,
    total,
    tests: tests.length,
    testsShown: Math.min(tests.length, maxTests),
    files: visible.filter((file) => shown.has(file)),
    others: others.length,
    hidden,
    coverage: reasons.length > 0 ? "partial" : nextCursor !== null || tests.length > maxTests ? "truncated" : "complete",
    reasons,
    offset: cursor,
    cursor: nextCursor,
    unresolved: unresolved.slice(0, maxUnresolved),
    unresolvedCount: unresolved.length,
    scanned: code.length,
    edges,
    tsVersion: ts.version,
  };
}

const COVERAGE_LABEL = { complete: "빠진 것 없음", truncated: "목록 잘림", partial: "빠졌을 수 있음" };

function format(result) {
  const lines = [
    `바뀐 파일 ${result.changed}개 중 추적한 것 ${result.tracked}개 → 영향 ${result.total}개 (테스트 ${result.tests}개) · ${result.hops.length}단계 · ${COVERAGE_LABEL[result.coverage]}`,
    `상태: ${result.coverage}`,
  ];
  if (result.reasons.length > 0) {
    lines.push(`빠진 파일이 있을 수 있다: ${result.reasons.join(", ")}.`);
  }
  if (result.cursor !== null || result.offset > 0) {
    const shown = result.files.filter((file) => !file.test).length;
    const next = result.cursor === null ? "마지막 묶음이다" : `다음 묶음: --cursor ${result.cursor}`;
    lines.push(`테스트가 아닌 파일 ${result.others}개 중 ${result.offset + 1}~${result.offset + shown}번째만 실었다(테스트는 따로 싣는다). ${next}`);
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
    lines.push("못 찾은 길:");
    for (const { from, spec } of result.unresolved) {
      lines.push(`- ${UNSAFE.test(from) ? "(이름을 싣지 않은 파일)" : from} → ${UNSAFE.test(spec) ? "(싣지 않은 문자열)" : JSON.stringify(spec)}`);
    }
    if (result.unresolvedCount > result.unresolved.length) {
      lines.push(`- 그 밖에 ${result.unresolvedCount - result.unresolved.length}건`);
    }
  }
  lines.push("테스트 표시는 파일 이름으로 고른 것이다. import 로 이어지지 않는 연결(문자열 경로, 설정 파일, 다른 언어)은 이 목록에 없다.");
  lines.push(`훑은 파일 ${result.scanned}개, 간선 ${result.edges}개, typescript ${result.tsVersion}`);
  return lines.join("\n") + "\n";
}

function toJson(result) {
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
    unresolved: result.unresolved.filter(({ from, spec }) => !UNSAFE.test(from) && !UNSAFE.test(spec)),
    unresolvedCount: result.unresolvedCount,
  };
}

function writeJson(result, file) {
  if (!file) {
    return;
  }
  try {
    fs.writeFileSync(file, JSON.stringify(toJson(result), null, 2) + "\n");
  } catch (error) {
    console.error(`영향 범위 JSON 을 쓰지 못했어요: ${error.message}`.split("\n")[0]);
  }
}

const GRAPH_MAX_FILES = 20000;
const GRAPH_MAX_EDGES = 200000;
function graph(root, { maxFiles = GRAPH_MAX_FILES, maxEdges = GRAPH_MAX_EDGES } = {}) {
  const scanned = scan(root);
  if (!scanned) {
    return null;
  }
  const { all, code, importers, ambient, unresolvedAll, edges, brokenConfigs } = scanned;
  const listed = [...new Set([...code, ...importers.keys()])];
  const files = listed.filter((file) => !UNSAFE.test(file)).sort();
  const counts = { scanned: code.length, edges, tsVersion: ts.version };
  if (files.length > maxFiles || edges > maxEdges) {
    return { version: 1, tooLarge: true, ...counts };
  }
  const index = new Map(files.map((file, number) => [file, number]));
  const numbersOf = (names) => [...names].map((file) => index.get(file)).filter((number) => number !== undefined).sort((a, b) => a - b);
  const unresolved = new Map();
  for (const { from } of unresolvedAll) {
    unresolved.set(from, (unresolved.get(from) || 0) + 1);
  }
  return {
    version: 1,
    files,
    importers: files.map((file) => numbersOf(importers.get(file) || [])),
    tests: numbersOf(files.filter(isTest)),
    ambient: numbersOf(ambient),
    unresolved: numbersOf(unresolved.keys()).map((number) => [number, unresolved.get(files[number])]),
    hidden: listed.length - files.length,
    brokenConfigs: brokenConfigs.size,
    unparsed: [...all].filter((file) => UNPARSED.test(file)).length,
    ...counts,
  };
}

function main(argv) {
  const paths = [];
  let cursor = 0;
  let stdin0 = false;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--") {
      paths.push(...argv.slice(i + 1));
      break;
    } else if (argv[i] === "--stdin0") {
      stdin0 = true;
    } else if (argv[i] === "--cursor" && /^\d+$/.test(argv[i + 1] || "")) {
      cursor = Number(argv[i += 1]);
    } else if (argv[i].startsWith("-")) {
      console.error("사용법: node impact.js [--cursor N] [--stdin0] [--] <저장소 기준 경로>...");
      return 1;
    } else {
      paths.push(argv[i]);
    }
  }
  if (stdin0) {
    paths.push(...fs.readFileSync(0, "utf8").split("\0").filter(Boolean));
  }
  const graphFile = process.env.IMPACT_GRAPH_FILE;
  if (graphFile && !stdin0 && paths.length === 0) {
    try {
      const table = graph(process.cwd());
      if (!table) {
        return 2;
      }
      fs.writeFileSync(graphFile, JSON.stringify(table) + "\n");
      return 0;
    } catch (error) {
      console.error(`영향 범위 표 오류: ${error.message}`.split("\n")[0]);
      return 1;
    }
  }
  let result;
  try {
    result = impact(process.cwd(), paths, { cursor });
  } catch (error) {
    console.error(`영향 범위 계산 오류: ${error.message}`.split("\n")[0]);
    return 1;
  }
  if (!result) {
    return 2;
  }
  if (stdin0 || paths.length > 0) {
    process.stdout.write(format(result));
    writeJson(result, process.env.IMPACT_JSON_FILE);
  }
  return 0;
}

if (require.main === module) {
  process.exitCode = main(process.argv.slice(2));
}

module.exports = { impact, format, graph };
