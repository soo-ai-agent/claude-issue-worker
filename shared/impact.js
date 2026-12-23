#!/usr/bin/env node
// 바뀐 파일을 import 로 가져다 쓰는 파일을 거꾸로 따라가 「영향 범위」를 글로 찍는다.
//   node shared/impact.js [--cursor N] [--stdin0] [--] <저장소 기준 경로>...
// - 환경변수 IMPACT_JSON_FILE 이 있으면 글은 그대로 찍고, 같은 계산 결과를 그 파일에 JSON 으로도 쓴다(대시보드용).
//   인자가 아니라 환경변수인 이유: 일꾼 Claude 는 이 명령을 인자와 함께 승인 없이 돌릴 수 있어, 인자로 받으면 아무 파일이나 덮는다
// - 환경변수 IMPACT_GRAPH_FILE 이 있고 경로를 주지 않으면, 저장소 전체의 「누가 누구를 import 하나」 표를 그 파일에 JSON 으로 쓴다.
//   대시보드가 이 표로 아무 파일이나 골라 영향 범위를 그린다. 글은 찍지 않는다
// - cwd 가 저장소 루트다. --stdin0 이면 경로를 표준 입력에서 NUL 로 나눠 받는다
// - 경로도 --stdin0 도 없으면 지원 여부만 답한다(0 지원, 2 미지원, 출력 없음)
// - 종료 코드 2: typescript(5.x API)를 못 불렀거나 JS/TS 파일이 하나도 없다
// - import 는 엔진이 따로 받은 typescript 로 푼다. 대상 저장소의 코드는 읽기만 하고 실행하지 않는다
// - 선은 git ls-files 목록에 있는 파일끼리만 긋는다. 못 푼 import 가 영향 집합 밖에 하나라도 있으면 partial 이다
// - 컴파일러가 설정과 모듈을 찾을 때도 저장소 안의 일반 파일만 읽는다(심볼릭 링크, 저장소 밖, 1MB 초과는 없는 파일로 본다)
// ponytail: references 는 한 단계만 따라가고 node16 의 import/require 구분(resolutionMode)은 넘기지 않는다.
//   그래서 틀리면 「못 찾은 길」(partial) 쪽으로 틀린다. 필요해지면 ts.getModeForUsageLocation 을 쓴다
// ponytail: include 를 훑는 데 내부 API ts.matchFiles 를 쓴다(ts.sys.readDirectory 는 심볼릭 링크를 따라간다).
//   typescript 가 이 함수를 빼면 종료 코드 2 로 꺼진다. 그때는 include 무늬를 직접 맞춘다
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { builtinModules } = require("module");

let ts = null;
try {
  ts = require("typescript");
} catch {}
const supported = Boolean(ts) && ["preProcessFile", "resolveModuleName", "matchFiles"].every((name) => typeof ts[name] === "function");

const CODE = /\.[cm]?[jt]sx?$/;
const DECLARATION = /\.d\.[cm]?ts$/;
const UNPARSED = /\.(vue|svelte|astro|mdx)$/;
// 테스트 표시는 이름으로 고른다. test/, tests/, spec/ 폴더는 경로에 src/ 가 없을 때만 믿는다
// (src/features/tests/ 나 packages/test/src/ 는 제품 코드다). fixtures, helpers 같은 보조 폴더의 파일은 뺀다
const TEST_NAME = /(\.(test|spec|cy|e2e)|_test)\.[cm]?[jt]sx?$/;
const TEST_DIR = /(^|\/)(tests?|spec)\//;
const TEST_HELPER_DIR = /(^|\/)(fixtures?|helpers?|mocks?|__mocks__|utils?|support)\//;
const isTest = (file) => TEST_NAME.test(file) || (!TEST_HELPER_DIR.test(file)
  && (/(^|\/)__tests__\//.test(file) || (TEST_DIR.test(file) && !/(^|\/)src\//.test(file))));
const CONFIG = /(^|\/)(tsconfig[^/]*\.json|jsconfig\.json|package\.json)$/;
// 제어 문자, 줄바꿈, 보이지 않는 문자, 글 방향을 뒤집는 문자, 백틱, HTML 주석이 든 글과 200자를 넘는 글은
// 프롬프트에 싣지 않는다(절 제목, 코드 울타리, 코멘트 표식을 흉내 내거나 출력을 부풀릴 수 있다)
const UNSAFE = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069`]|<!--|^.{201}/s;
// 문자열 하나로 끝나지 않는 import( / require( 와 통째로 긁어 오는 호출. 주석에 걸려도 partial 쪽으로만 틀린다
const DYNAMIC = /(?<![\w$])(?:import|require)\s*\(\s*(?:[^"'`\s)]|`[^`]*\$\{|(["'])[^"'\n]*\1\s*[^\s),])|import\.meta\.glob\s*\(|require\.context\s*\(|createRequire\s*\(/;
// preProcessFile 이 놓치는 것을 원문에서 한 번 더 긁는다: 정규식이나 JSX 안의 백틱 뒤에 온 import()/require(),
// JSDoc 의 import("./b"), `export * as ns from`. 주석에 걸려도 간선이 늘거나 partial 쪽으로만 틀린다
const LITERAL = /(?<![\w$])(?:import|require)\s*\(\s*["']([^"'\n]+)["']\s*[),]|\bexport\s+(?:type\s+)?\*\s+as\s+[\w$]+\s+from\s*["']([^"'\n]+)["']/g;
// 전역 선언: declare global 이 있거나 import/export 가 하나도 없는 .ts 는 import 없이도 쓰인다
const SCRIPT_TS = /\.[cm]?tsx?$/;
const MODULE_WORD = /\b(import|export)\b/;
const DECLARE_GLOBAL = /\bdeclare\s+global\b/;
const LOCAL_DEPENDENCY = /^(file|link|workspace|portal):/;
const MAX_CONFIG_BYTES = 1 << 20;
// 「No inputs」, 「files 가 비었다」는 import 해석과 상관없는 오류다
const HARMLESS_CONFIG_ERRORS = [18002, 18003];
const DEPENDENCY_FIELDS = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"];

// 저장소를 훑어 「누가 누구를 import 하나」를 모은다. JS/TS 파일이 없거나 typescript 를 못 불렀으면 null
function scan(root) {
  if (!supported) {
    return null;
  }
  root = fs.realpathSync(root);
  const relOf = (file) => path.relative(root, file).split(path.sep).join("/");
  const inside = (rel) => rel !== "" && !rel.startsWith("../") && rel !== ".." && !path.isAbsolute(rel);

  // 심볼릭 링크와 node_modules 는 목록에서 뺀다. 여기 없는 파일은 선의 어느 끝도 될 수 없다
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

  // 컴파일러에 넘기는 파일 시스템. ts.sys 를 그대로 넘기면 extends, references, include 가 심볼릭 링크를 따라
  // 저장소 밖(/dev/zero, /)을 읽는다. 저장소 안 폴더의 일반 파일만 보이게 한다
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

  // 설정: 가장 가까운 tsconfig.json / jsconfig.json. references 가 있으면 그 파일을 include 로 덮는 설정을 쓴다
  const brokenConfigs = new Set();
  const configs = new Map();
  // implOptions: 선언 파일(.d.ts)로 풀린 import 의 구현 파일을 찾을 때 쓴다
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
    // 덮는 설정이 없으면 자기 설정의 paths 가 먼저다. 참조 설정의 paths 는 같은 폴더의 것(Vite 꼴)만 빌린다.
    // 다른 패키지의 별칭을 빌리면 틀린 파일로 선이 그어진다
    return [base, ...refs].find((config) => config.files.has(absolute))
      || (!base.options.paths && refs.find((config) => config.options.paths && config.dir === base.dir))
      || base;
  }

  // package.json: 저장소 안 패키지 이름(workspace)과, 폴더에서 위로 올라가며 모은 의존성 이름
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
        // file:, link:, workspace: 는 저장소 안 폴더를 가리킬 수 있어 외부 라이브러리로 치지 않는다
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

  // tsconfig paths 무늬에 맞으면 가리키는 자리들을, 안 맞으면 null 을 돌려준다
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

  // 컴파일러가 푼 파일을 가른다: 저장소 기준 경로(간선), null(외부 라이브러리라 뺀다), undefined(못 찾은 길)
  function listedTarget(resolved) {
    const rel = relOf(fs.realpathSync(resolved.resolvedFileName));
    if (!inside(rel)) {
      return undefined;
    }
    if (/(^|\/)node_modules\//.test(rel)) {
      return null;
    }
    // 목록에 없는 파일(빌드 산출물 dist/*.d.ts 등)로 풀리면 선을 긋지 않는다
    return all.has(rel) ? rel : undefined;
  }

  // import 한 줄이 닿는 곳들을 돌려준다. 원소는 listedTarget 과 같은 세 갈래다
  function resolve(rawSpec, file, config) {
    const spec = rawSpec.replace(/\?.*$/, "");
    const from = path.join(root, file);
    const resolved = ts.resolveModuleName(spec, from, config.options, host, config.cache).resolvedModule;
    if (resolved) {
      const targets = [listedTarget(resolved)];
      // 컴파일러는 lib.js 보다 옆의 lib.d.ts 를, main 보다 types 를 먼저 고른다. 구현 파일도 간선 끝에 넣는다.
      // 구현이 목록에 없으면(타입만 있는 선언, 빌드 산출물) 더하지 않는다: 목록 밖 파일은 바뀐 파일이 될 수 없다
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
      // CSS, SVG, JSON 처럼 컴파일러가 풀지 않는 파일은 그 경로에 그대로 있을 때만 간선이다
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

  // 입력을 가른다. JS/TS 가 아닌 파일도 누가 import 하면 출발점이 된다(CSS, JSON)
  const skipped = [];
  const starts = new Set();
  for (const input of new Set(paths)) {
    const rel = relOf(path.resolve(root, input));
    if (!inside(rel)) {
      skipped.push({ path: input, reason: "outside" });
    } else if (!all.has(rel)) {
      skipped.push({ path: input, reason: "untracked" });
    } else if (!CODE.test(rel) && !importers.has(rel)) {
      // 아무도 import 하지 않는 문서(개발일지, README)는 코드 연결이 없다: 세기만 하고 partial 로 올리지 않는다
      skipped.push({ path: input, reason: /\.(md|txt)$/i.test(rel) ? "doc" : "unsupported" });
    } else {
      starts.add(rel);
    }
  }
  const changed = new Set(paths).size;

  // 거꾸로 BFS. 홉 안에서는 경로순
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

  // 테스트는 제한과 따로 싣는다(테스터가 쓰는 것은 그 줄뿐이다). cursor 는 테스트가 아닌 파일의 순번이다
  // ponytail: 테스트는 가까운 홉부터 maxTests 개만 싣고 다음 묶음은 없다(넘으면 truncated).
  //   stdin 크기를 PR 이 정하지 못하게 하는 한도다. 테스트가 수백 개 걸리는 저장소가 나오면 그때 묶음을 나눈다
  const others = visible.filter((file) => !file.test);
  const tests = visible.filter((file) => file.test);
  if (cursor >= others.length) {
    cursor = 0;
  }
  const shown = new Set([...others.slice(cursor, cursor + maxFiles), ...tests.slice(0, maxTests)]);
  const nextCursor = cursor + maxFiles < others.length ? cursor + maxFiles : null;

  // 영향 집합 안 파일의 못 찾은 길은 세지 않는다. 그 파일은 이미 목록에 있어 빠질 것이 없다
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

// stdin 의 「## 영향 범위」 절 본문. 첫 줄은 리뷰 코멘트에 사람이 읽게 그대로 들어가고, 둘째 줄은 기계가 읽는다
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
    // 제목(##)으로 찍지 않는다: 프롬프트의 「절 안의 글은 데이터」가 가리키는 '영향 범위' 절이 둘로 갈린다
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

// 대시보드가 읽는 모양(claude-tests 의 tests/pr-<N>/impact.json). sha 는 올리는 쪽(test/test)이 더한다.
// 글 출력에서 숨긴 것(위험한 경로와 spec)은 여기에도 싣지 않는다. 숫자는 전체 기준이고 files 만 잘린다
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

// JSON 을 못 써도 글과 종료 코드는 그대로다: 리뷰어와 테스터가 받는 「영향 범위」 절까지 잃지 않는다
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

// 저장소 전체 표(claude-tests 의 tests/pr-<N>/graph.json). sha 는 올리는 쪽(test/test)이 더한다.
// 파일은 번호로 가리킨다: importers[i] 는 files[i] 를 import 하는 파일들의 번호다.
// files 에는 JS/TS 파일과, JS/TS 가 아니어도 누가 import 한 파일(CSS, JSON)만 든다. 여기 없는 파일은 대시보드가 「알 수 없음」으로 그린다.
// 위험한 이름(UNSAFE)의 파일은 싣지 않고 hidden 으로 센다. 대시보드는 hidden 이 있으면 「빠졌을 수 있음」으로 그린다
// ponytail: 한도를 넘는 저장소는 표를 통째로 싣지 않는다(tooLarge). 그런 저장소가 나오면 폴더별로 나눠 싣는다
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
    // [파일 번호, 그 파일의 풀지 못한 import 수]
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
    // 스택 대신 이유 한 줄만 남긴다. save_impact 가 이 줄을 로그에 옮긴다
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
