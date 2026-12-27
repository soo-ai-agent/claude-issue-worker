// 이 파일이 하는 일: import 를 푸는 데 필요한 설정(tsconfig.json, jsconfig.json, package.json)을 읽는다
const fs = require("fs");
const path = require("path");
const { getRelativePath, isInsidePath } = require("./files");
const { ts } = require("./typescript");

const MAX_CONFIG_BYTES = 1024 * 1024;

// typescript 의 오류 번호. 둘 다 「컴파일할 파일이 없다」는 뜻이라 import 를 푸는 데는 지장이 없다
const EMPTY_FILES_ERROR = 18002;
const NO_INPUTS_ERROR = 18003;
const HARMLESS_CONFIG_ERRORS = [EMPTY_FILES_ERROR, NO_INPUTS_ERROR];

const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
];
const LOCAL_DEPENDENCY = /^(file|link|workspace|portal):/; // file:./ui, workspace:*

// 한 번 구한 답을 적어 두고, 같은 것을 다시 물으면 적어 둔 답을 준다
function cacheResults(makeResult) {
  const results = new Map();
  return (key) => {
    if (!results.has(key)) {
      results.set(key, makeResult(key));
    }
    return results.get(key);
  };
}

function keepName(name) {
  return name;
}

// typescript 는 파일을 읽을 때 여기 적힌 함수만 부른다.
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
    if (!stat || !stat.isFile() || stat.size > MAX_CONFIG_BYTES) {
      return false;
    }
    return isInsideDir(path.dirname(file));
  }

  function readSafeFile(file) {
    return isSafeFile(file) ? fs.readFileSync(file, "utf8") : undefined;
  }

  function isSafeDir(dir) {
    return isInsideDir(dir) && fs.statSync(dir).isDirectory();
  }

  function listEntries(dir) {
    const folder = dir || root;
    if (!isInsideDir(folder)) {
      return { files: [], directories: [] };
    }
    const entries = fs.readdirSync(folder, { withFileTypes: true });
    const files = entries.filter((entry) => entry.isFile());
    const directories = entries.filter((entry) => entry.isDirectory());
    return {
      files: files.map((entry) => entry.name),
      directories: directories.map((entry) => entry.name),
    };
  }

  const isCaseSensitive = ts.sys.useCaseSensitiveFileNames;

  // tsconfig 의 include, exclude 에 맞는 파일을 찾는다
  function readDirectory(dir, extensions, excludes, includes, depth) {
    return ts.matchFiles(
      dir,
      extensions,
      excludes,
      includes,
      isCaseSensitive,
      root,
      depth,
      listEntries,
      keepName,
    );
  }

  return {
    useCaseSensitiveFileNames: isCaseSensitive,
    getCurrentDirectory: () => root,
    fileExists: isSafeFile,
    readFile: readSafeFile,
    directoryExists: isSafeDir,
    realpath: (file) => ts.sys.realpath(file),
    readDirectory,
  };
}

function makeModuleLookup(root, options) {
  return { options, cache: ts.createModuleResolutionCache(root, keepName, options) };
}

function makeConfig(root, { dir, options, files, references }) {
  return {
    dir,
    options,
    files: new Set(files),
    references,
    lookup: makeModuleLookup(root, options),
    // .d.ts 와 짝이 되는 구현 파일(.js)을 찾을 때 쓴다
    implementationLookup: makeModuleLookup(root, {
      ...options,
      allowJs: true,
      noDtsResolution: true,
    }),
  };
}

function makeConfigReader(root, files, host) {
  const brokenConfigs = new Set();
  const defaultConfig = makeConfig(root, {
    dir: root,
    options: { allowJs: true, moduleResolution: ts.ModuleResolutionKind.Bundler },
    files: [],
    references: [],
  });

  const readConfig = cacheResults((file) => {
    const dir = path.dirname(file);
    const raw = ts.readConfigFile(file, host.readFile);
    const parsed = ts.parseJsonConfigFileContent(raw.config || {}, host, dir, undefined, file);

    const errors = [raw.error, ...parsed.errors].filter(Boolean);
    if (errors.some((error) => !HARMLESS_CONFIG_ERRORS.includes(error.code))) {
      brokenConfigs.add(file);
    }

    const references = parsed.projectReferences || [];
    return makeConfig(root, {
      dir,
      options: parsed.options,
      files: parsed.fileNames,
      references: references.map((reference) => ts.resolveProjectReferencePath(reference)),
    });
  });

  // 같은 폴더부터 위로 올라가며 처음 만나는 설정을 쓴다
  const getNearestConfig = cacheResults((dir) => {
    const candidates = [
      path.posix.join(dir, "tsconfig.json"),
      path.posix.join(dir, "jsconfig.json"),
    ];
    const configFile = candidates.find((file) => files.has(file));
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
    const referenced = nearest.references.map((reference) => readConfig(reference));

    const absolutePath = path.join(root, file);
    const owner = [nearest, ...referenced].find((config) => config.files.has(absolutePath));
    if (owner) {
      return owner;
    }
    if (nearest.options.paths) {
      return nearest;
    }
    // 다른 폴더의 설정에 적힌 별칭(paths)은 다른 패키지의 것이라 빌리지 않는다
    const sameDirConfig = referenced.find(
      (config) => config.options.paths && config.dir === nearest.dir,
    );
    return sameDirConfig || nearest;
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
  const packages = new Map();
  for (const file of files) {
    if (path.posix.basename(file) === "package.json") {
      packages.set(file, readPackageJson(path.join(root, file)));
    }
  }
  const packageNames = [...packages.values()].map((packageJson) => packageJson.name);
  const workspaceNames = new Set(packageNames.filter(Boolean));

  // 이 폴더에서 쓸 수 있는 외부 라이브러리 이름. 위 폴더의 package.json 에 적힌 것도 쓸 수 있다
  const getDependencies = cacheResults((dir) => {
    const parentNames = dir === "." ? [] : getDependencies(path.posix.dirname(dir));
    const names = new Set(parentNames);
    const packageJson = packages.get(path.posix.join(dir, "package.json")) || {};
    for (const field of DEPENDENCY_FIELDS) {
      // 값이 없거나 객체가 아닌 package.json 에서도 멈추지 않게 Object() 로 감싼다
      for (const [name, version] of Object.entries(Object(packageJson[field]))) {
        if (LOCAL_DEPENDENCY.test(String(version))) {
          names.delete(name);
        } else {
          names.add(name);
        }
      }
    }
    return names;
  });

  return { workspaceNames, getDependencies };
}

module.exports = { makeSafeHost, makeConfigReader, makePackageReader };
