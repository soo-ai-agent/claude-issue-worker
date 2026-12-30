const fs = require("fs");
const { builtinModules } = require("module");
const path = require("path");
const { DECLARATION_FILE, NODE_MODULES_DIR, getRelativePath, isInsidePath } = require("./files");
const { ts } = require("./typescript");

const EXTERNAL = { kind: "external" };
const MISSING = { kind: "missing" };

const QUERY_AFTER_PATH = /\?.*$/; // "./icon.svg?react" 의 "?react"
const RELATIVE_PATH = /^\.\.?(\/|$)/; // "./cart", "../cart", ".."

function findListedFile(repo, absolutePaths) {
  const relativePaths = absolutePaths.map((file) => getRelativePath(repo.root, file));
  const listedPath = relativePaths.find((file) => repo.files.has(file));
  return listedPath ? { kind: "file", path: listedPath } : MISSING;
}

function getModuleTarget(repo, resolvedModule) {
  const realPath = fs.realpathSync(resolvedModule.resolvedFileName);
  const file = getRelativePath(repo.root, realPath);
  if (!isInsidePath(file)) {
    return MISSING;
  }
  if (NODE_MODULES_DIR.test(file)) {
    return EXTERNAL;
  }
  return repo.files.has(file) ? { kind: "file", path: file } : MISSING;
}

function findModule(repo, spec, file, lookup) {
  const absolutePath = path.join(repo.root, file);
  const found = ts.resolveModuleName(spec, absolutePath, lookup.options, repo.host, lookup.cache);
  return found.resolvedModule;
}

function resolveWithCompiler(repo, spec, file, config) {
  const resolvedModule = findModule(repo, spec, file, config.lookup);
  if (!resolvedModule) {
    return [];
  }
  const target = getModuleTarget(repo, resolvedModule);
  if (!DECLARATION_FILE.test(resolvedModule.resolvedFileName)) {
    return [target];
  }

  // .d.ts 는 자료형만 적은 파일이라, 실제 코드가 든 짝(.js)이 바뀌어도 영향을 받는다
  const implementation = findModule(repo, spec, file, config.implementationLookup);
  if (!implementation) {
    return [target];
  }
  const implementationTarget = getModuleTarget(repo, implementation);
  return implementationTarget.kind === "file" ? [target, implementationTarget] : [target];
}

// 별칭 "@/*" 에 "@/cart/total" → "cart/total"
function findStarText(spec, alias) {
  const [head, tail] = alias.split("*");
  if (tail === undefined) {
    return spec === head ? "" : null;
  }
  const isLongEnough = spec.length >= head.length + tail.length;
  if (!isLongEnough || !spec.startsWith(head) || !spec.endsWith(tail)) {
    return null;
  }
  return spec.slice(head.length, spec.length - tail.length);
}

function findAliasPaths(repo, spec, options) {
  const base = options.pathsBasePath || options.baseUrl || repo.root;
  let aliasPaths = null;
  for (const [alias, places] of Object.entries(options.paths || {})) {
    const starText = findStarText(spec, alias);
    if (starText === null) {
      continue;
    }
    const paths = places.map((place) => path.resolve(base, place.replace("*", starText)));
    aliasPaths = [...(aliasPaths || []), ...paths];
  }
  return aliasPaths;
}

// "lodash/fp" → "lodash", "@scope/ui/button" → "@scope/ui"
function getPackageName(spec) {
  const partCount = spec.startsWith("@") ? 2 : 1;
  return spec.split("/").slice(0, partCount).join("/");
}

// typescript 는 CSS, 이미지, 설치하지 않은 라이브러리를 찾지 못한다
function resolveByName(repo, spec, file, options) {
  const dir = path.posix.dirname(file);
  if (RELATIVE_PATH.test(spec) || path.isAbsolute(spec)) {
    return findListedFile(repo, [path.resolve(repo.root, dir, spec)]);
  }

  const aliasPaths = findAliasPaths(repo, spec, options);
  if (aliasPaths) {
    return findListedFile(repo, aliasPaths);
  }

  // 저장소 안의 다른 패키지는 외부 라이브러리가 아니므로, 어느 파일인지 모른다고 답한다
  const packageName = getPackageName(spec);
  if (repo.workspaceNames.has(packageName)) {
    return MISSING;
  }

  const isNodeModule = spec.startsWith("node:") || builtinModules.includes(spec);
  if (isNodeModule || repo.getDependencies(dir).has(packageName)) {
    return EXTERNAL;
  }
  return MISSING;
}

function resolveImport(repo, rawSpec, file, config) {
  const spec = rawSpec.replace(QUERY_AFTER_PATH, "");
  const targets = resolveWithCompiler(repo, spec, file, config);
  if (targets.length > 0) {
    return targets;
  }
  return [resolveByName(repo, spec, file, config.options)];
}

module.exports = { resolveImport, findListedFile };
