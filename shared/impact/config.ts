import fs from "node:fs";
import path from "node:path";
import { getRelativePath, isInsidePath } from "./files.ts";
import type {
  CompilerHost,
  CompilerOptions,
  ConfigFile,
  Diagnostic,
  FolderEntries,
  ParsedConfig,
  ProjectReference,
  Typescript,
} from "./typescript.ts";
import type { ModuleConfig, ModuleLookup, PathAlias } from "./types.ts";

const MAX_CONFIG_BYTES: number = 1024 * 1024;

const EMPTY_FILES_ERROR: number = 18002;
const NO_INPUTS_ERROR: number = 18003;
const NO_FILES_TO_COMPILE_ERRORS: number[] = [EMPTY_FILES_ERROR, NO_INPUTS_ERROR];

type DependencyField = "dependencies" | "devDependencies" | "peerDependencies" | "optionalDependencies";

const DEPENDENCY_FIELDS: DependencyField[] = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
];
const LOCAL_DEPENDENCY: RegExp = /^(file|link|workspace|portal):/; // file:./ui, workspace:*

interface PackageJsonFile extends Partial<Record<DependencyField, Record<string, string>>> {
  name?: string;
}

interface PackageInfo {
  name: string;
  dependencies: [name: string, version: string][];
}

interface PackageReader {
  workspaceNames: Set<string>;
  getDependencies: (dir: string) => Set<string>;
}

interface ConfigReader {
  getConfig: (file: string) => ModuleConfig;
  brokenConfigs: Set<string>;
}

interface ConfigSource {
  dir: string;
  options: CompilerOptions;
  files: string[];
  references: string[];
}

const UNKNOWN_PACKAGE: PackageInfo = { name: "", dependencies: [] };

function cacheResults<Result>(makeResult: (key: string) => Result): (key: string) => Result {
  const results: Map<string, Result> = new Map();
  return (key: string): Result => {
    const cached: Result | undefined = results.get(key);
    if (cached !== undefined) {
      return cached;
    }
    const result: Result = makeResult(key);
    results.set(key, result);
    return result;
  };
}

function keepName(name: string): string {
  return name;
}

// ts.sys 는 심볼릭 링크를 따라 저장소 밖 파일까지 읽으므로 컴파일러에 그대로 넘기지 않는다
export function makeSafeHost(ts: Typescript, root: string): CompilerHost {
  const isInsideDir: (dir: string) => boolean = cacheResults((dir: string): boolean => {
    try {
      const realDir: string = fs.realpathSync(dir);
      return realDir === root || isInsidePath(getRelativePath(root, realDir));
    } catch {
      return false;
    }
  });

  function isSafeFile(file: string): boolean {
    const stat: fs.Stats | undefined = fs.lstatSync(file, { throwIfNoEntry: false });
    if (stat === undefined || !stat.isFile() || stat.size > MAX_CONFIG_BYTES) {
      return false;
    }
    return isInsideDir(path.dirname(file));
  }

  function readSafeFile(file: string): string | undefined {
    return isSafeFile(file) ? fs.readFileSync(file, "utf8") : undefined;
  }

  function isSafeDir(dir: string): boolean {
    return isInsideDir(dir) && fs.statSync(dir).isDirectory();
  }

  function listEntries(dir: string): FolderEntries {
    if (!isInsideDir(dir)) {
      return { files: [], directories: [] };
    }
    const entries: fs.Dirent[] = fs.readdirSync(dir, { withFileTypes: true });
    const files: fs.Dirent[] = entries.filter((entry: fs.Dirent): boolean => entry.isFile());
    const directories: fs.Dirent[] = entries.filter((entry: fs.Dirent): boolean => entry.isDirectory());
    return {
      files: files.map((entry: fs.Dirent): string => entry.name),
      directories: directories.map((entry: fs.Dirent): string => entry.name),
    };
  }

  const isCaseSensitive: boolean = ts.sys.useCaseSensitiveFileNames;

  function readDirectory(
    dir: string,
    extensions: readonly string[],
    excludes: readonly string[] | undefined,
    includes: readonly string[],
    depth?: number,
  ): string[] {
    return ts.matchFiles(dir, extensions, excludes, includes, isCaseSensitive, root, depth, listEntries, keepName);
  }

  return {
    useCaseSensitiveFileNames: isCaseSensitive,
    getCurrentDirectory: (): string => root,
    fileExists: isSafeFile,
    readFile: readSafeFile,
    directoryExists: isSafeDir,
    realpath: (file: string): string => ts.sys.realpath(file),
    readDirectory,
  };
}

function listAliases(root: string, options: CompilerOptions): PathAlias[] {
  const base: string = options.baseUrl ?? options.pathsBasePath ?? root;
  return Object.entries(options.paths ?? {}).map(([pattern, places]: [string, string[]]): PathAlias => {
    const hasStar: boolean = pattern.includes("*");
    const [head, tail]: string[] = hasStar ? pattern.split("*") : [pattern, ""];
    const targets: string[] = places.map((place: string): string => path.resolve(base, place));
    return { head, tail, hasStar, targets };
  });
}

export function makeConfigReader(ts: Typescript, root: string, files: Set<string>, host: CompilerHost): ConfigReader {
  const brokenConfigs: Set<string> = new Set();

  function makeModuleLookup(options: CompilerOptions): ModuleLookup {
    return { options, cache: ts.createModuleResolutionCache(root, keepName, options) };
  }

  function makeConfig(source: ConfigSource): ModuleConfig {
    return {
      dir: source.dir,
      aliases: listAliases(root, source.options),
      files: new Set(source.files),
      references: source.references,
      lookup: makeModuleLookup(source.options),
      implementationLookup: makeModuleLookup({ ...source.options, allowJs: true, noDtsResolution: true }),
    };
  }

  const defaultConfig: ModuleConfig = makeConfig({
    dir: root,
    options: { allowJs: true, moduleResolution: ts.ModuleResolutionKind.Bundler },
    files: [],
    references: [],
  });

  const readConfig: (file: string) => ModuleConfig = cacheResults((file: string): ModuleConfig => {
    const dir: string = path.dirname(file);
    const { config, error: readError }: ConfigFile = ts.readConfigFile(file, host.readFile);
    const parsed: ParsedConfig = ts.parseJsonConfigFileContent(config, host, dir, {}, file);

    const errors: Diagnostic[] = readError === undefined ? parsed.errors : [readError, ...parsed.errors];
    if (errors.some((error: Diagnostic): boolean => !NO_FILES_TO_COMPILE_ERRORS.includes(error.code))) {
      brokenConfigs.add(file);
    }

    const references: ProjectReference[] = parsed.projectReferences ?? [];
    return makeConfig({
      dir,
      options: parsed.options,
      files: parsed.fileNames,
      references: references.map((reference: ProjectReference): string => ts.resolveProjectReferencePath(reference)),
    });
  });

  const getNearestConfig: (dir: string) => ModuleConfig = cacheResults((dir: string): ModuleConfig => {
    const candidates: string[] = [path.posix.join(dir, "tsconfig.json"), path.posix.join(dir, "jsconfig.json")];
    const configFile: string | undefined = candidates.find((file: string): boolean => files.has(file));
    if (configFile !== undefined) {
      return readConfig(path.join(root, configFile));
    }
    if (dir === ".") {
      return defaultConfig;
    }
    return getNearestConfig(path.posix.dirname(dir));
  });

  function getConfig(file: string): ModuleConfig {
    const nearest: ModuleConfig = getNearestConfig(path.posix.dirname(file));
    const referenced: ModuleConfig[] = nearest.references.map(readConfig);

    const absolutePath: string = path.join(root, file);
    const owner: ModuleConfig | undefined = [nearest, ...referenced].find((config: ModuleConfig): boolean =>
      config.files.has(absolutePath),
    );
    if (owner !== undefined) {
      return owner;
    }
    const samePackageConfigs: ModuleConfig[] = referenced.filter(
      (config: ModuleConfig): boolean => config.dir === nearest.dir,
    );
    const configWithAliases: ModuleConfig | undefined = [nearest, ...samePackageConfigs].find(
      (config: ModuleConfig): boolean => config.aliases.length > 0,
    );
    return configWithAliases ?? nearest;
  }

  return { getConfig, brokenConfigs };
}

function readPackageJson(file: string): PackageInfo {
  try {
    const json: PackageJsonFile = JSON.parse(fs.readFileSync(file, "utf8"));
    return {
      name: json.name ?? "",
      dependencies: DEPENDENCY_FIELDS.flatMap((field: DependencyField): [string, string][] =>
        Object.entries(json[field] ?? {}),
      ),
    };
  } catch {
    return UNKNOWN_PACKAGE;
  }
}

export function makePackageReader(root: string, files: Set<string>): PackageReader {
  const packages: Map<string, PackageInfo> = new Map();
  for (const file of files) {
    if (path.posix.basename(file) === "package.json") {
      packages.set(path.posix.dirname(file), readPackageJson(path.join(root, file)));
    }
  }
  const packageNames: string[] = [...packages.values()].map((info: PackageInfo): string => info.name);

  const getDependencies: (dir: string) => Set<string> = cacheResults((dir: string): Set<string> => {
    const names: Set<string> = dir === "." ? new Set() : new Set(getDependencies(path.posix.dirname(dir)));
    const { dependencies }: PackageInfo = packages.get(dir) ?? UNKNOWN_PACKAGE;
    for (const [name, version] of dependencies) {
      if (LOCAL_DEPENDENCY.test(version)) {
        names.delete(name);
      } else {
        names.add(name);
      }
    }
    return names;
  });

  return { workspaceNames: new Set(packageNames), getDependencies };
}
