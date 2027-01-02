import fs from "node:fs";
import { builtinModules } from "node:module";
import path from "node:path";
import { DECLARATION_FILE, NODE_MODULES_DIR, getRelativePath, isInsidePath } from "./files.ts";
import type { ResolvedModule } from "./typescript.ts";
import type { ImportTarget, ModuleConfig, ModuleLookup, PathAlias, Repo } from "./types.ts";

const EXTERNAL: ImportTarget = { kind: "external" };
const MISSING: ImportTarget = { kind: "missing" };

const QUERY_AFTER_PATH: RegExp = /\?.*$/; // "./icon.svg?react" 의 "?react"
const RELATIVE_PATH: RegExp = /^\.\.?(\/|$)/; // "./cart", "../cart", ".."

export function findListedFile(repo: Repo, absolutePaths: string[]): ImportTarget {
  const relativePaths: string[] = absolutePaths.map((file: string): string => getRelativePath(repo.root, file));
  const listedPath: string | undefined = relativePaths.find((file: string): boolean => repo.files.has(file));
  return listedPath === undefined ? MISSING : { kind: "file", path: listedPath };
}

function getModuleTarget(repo: Repo, resolvedModule: ResolvedModule): ImportTarget {
  const realPath: string = fs.realpathSync(resolvedModule.resolvedFileName);
  const file: string = getRelativePath(repo.root, realPath);
  if (!isInsidePath(file)) {
    return MISSING;
  }
  if (NODE_MODULES_DIR.test(file)) {
    return EXTERNAL;
  }
  return repo.files.has(file) ? { kind: "file", path: file } : MISSING;
}

function findModule(repo: Repo, spec: string, file: string, lookup: ModuleLookup): ResolvedModule | undefined {
  const absolutePath: string = path.join(repo.root, file);
  return repo.ts.resolveModuleName(spec, absolutePath, lookup.options, repo.host, lookup.cache).resolvedModule;
}

function findWithCompiler(repo: Repo, spec: string, file: string, config: ModuleConfig): ImportTarget[] {
  const resolvedModule: ResolvedModule | undefined = findModule(repo, spec, file, config.lookup);
  if (resolvedModule === undefined) {
    return [];
  }
  const target: ImportTarget = getModuleTarget(repo, resolvedModule);
  if (!DECLARATION_FILE.test(resolvedModule.resolvedFileName)) {
    return [target];
  }

  // typescript 는 .d.ts 를 찾으면 실제 코드가 든 짝(.js)은 알려 주지 않는다
  const implementation: ResolvedModule | undefined = findModule(repo, spec, file, config.implementationLookup);
  if (implementation === undefined) {
    return [target];
  }
  const implementationTarget: ImportTarget = getModuleTarget(repo, implementation);
  return implementationTarget.kind === "file" ? [target, implementationTarget] : [target];
}

function isAliasOf(alias: PathAlias, spec: string): boolean {
  if (!alias.hasStar) {
    return spec === alias.head;
  }
  const isLongEnough: boolean = spec.length >= alias.head.length + alias.tail.length;
  return isLongEnough && spec.startsWith(alias.head) && spec.endsWith(alias.tail);
}

function listAliasPaths(alias: PathAlias, spec: string): string[] {
  const starText: string = spec.slice(alias.head.length, spec.length - alias.tail.length);
  return alias.targets.map((target: string): string => target.replace("*", starText));
}

// 예: "lodash/fp" → "lodash", "@scope/ui/button" → "@scope/ui"
function getPackageName(spec: string): string {
  const partCount: number = spec.startsWith("@") ? 2 : 1;
  return spec.split("/").slice(0, partCount).join("/");
}

// typescript 는 CSS, 이미지, 설치하지 않은 라이브러리를 찾지 못한다
function findByName(repo: Repo, spec: string, file: string, aliases: PathAlias[]): ImportTarget {
  const dir: string = path.posix.dirname(file);
  if (RELATIVE_PATH.test(spec) || path.isAbsolute(spec)) {
    return findListedFile(repo, [path.resolve(repo.root, dir, spec)]);
  }

  const matchedAliases: PathAlias[] = aliases.filter((alias: PathAlias): boolean => isAliasOf(alias, spec));
  if (matchedAliases.length > 0) {
    const aliasPaths: string[] = matchedAliases.flatMap((alias: PathAlias): string[] => listAliasPaths(alias, spec));
    return findListedFile(repo, aliasPaths);
  }

  const packageName: string = getPackageName(spec);
  if (repo.workspaceNames.has(packageName)) {
    return MISSING;
  }
  const isNodeModule: boolean = spec.startsWith("node:") || builtinModules.includes(spec);
  if (isNodeModule || repo.getDependencies(dir).has(packageName)) {
    return EXTERNAL;
  }
  return MISSING;
}

export function findImportTargets(repo: Repo, rawSpec: string, file: string, config: ModuleConfig): ImportTarget[] {
  const spec: string = rawSpec.replace(QUERY_AFTER_PATH, "");
  const targets: ImportTarget[] = findWithCompiler(repo, spec, file, config);
  return targets.length > 0 ? targets : [findByName(repo, spec, file, config.aliases)];
}
