import { createRequire } from "node:module";

export interface CompilerOptions {
  allowJs?: boolean;
  baseUrl?: string;
  moduleResolution?: number;
  noDtsResolution?: boolean;
  paths?: Record<string, string[]>;
  pathsBasePath?: string;
}

export interface FolderEntries {
  files: string[];
  directories: string[];
}

export interface CompilerHost {
  useCaseSensitiveFileNames: boolean;
  getCurrentDirectory: () => string;
  fileExists: (file: string) => boolean;
  readFile: (file: string) => string | undefined;
  directoryExists: (dir: string) => boolean;
  realpath: (file: string) => string;
  readDirectory: (
    dir: string,
    extensions: readonly string[],
    excludes: readonly string[] | undefined,
    includes: readonly string[],
    depth?: number,
  ) => string[];
}

export interface ResolutionCache {
  clear: () => void;
}

export interface ResolvedModule {
  resolvedFileName: string;
}

export interface Diagnostic {
  code: number;
}

export interface FileReference {
  fileName: string;
}

export interface ProjectReference {
  path: string;
}

export interface ParsedConfig {
  options: CompilerOptions;
  fileNames: string[];
  projectReferences?: ProjectReference[];
  errors: Diagnostic[];
}

export interface ConfigFile {
  config: unknown;
  error?: Diagnostic;
}

export interface PreProcessedFile {
  importedFiles: FileReference[];
  referencedFiles: FileReference[];
}

export interface Typescript {
  version: string;
  sys: { useCaseSensitiveFileNames: boolean; realpath: (file: string) => string };
  ModuleResolutionKind: { Bundler: number };
  preProcessFile: (text: string, readImportFiles: boolean, detectJavaScriptImports: boolean) => PreProcessedFile;
  createModuleResolutionCache: (
    root: string,
    getCanonicalFileName: (name: string) => string,
    options: CompilerOptions,
  ) => ResolutionCache;
  resolveModuleName: (
    spec: string,
    containingFile: string,
    options: CompilerOptions,
    host: CompilerHost,
    cache: ResolutionCache,
  ) => { resolvedModule: ResolvedModule | undefined };
  readConfigFile: (file: string, readFile: CompilerHost["readFile"]) => ConfigFile;
  parseJsonConfigFileContent: (
    config: unknown,
    host: CompilerHost,
    dir: string,
    existingOptions: CompilerOptions,
    configFile: string,
  ) => ParsedConfig;
  resolveProjectReferencePath: (reference: ProjectReference) => string;
  matchFiles: (
    dir: string,
    extensions: readonly string[],
    excludes: readonly string[] | undefined,
    includes: readonly string[],
    isCaseSensitive: boolean,
    currentDirectory: string,
    depth: number | undefined,
    listEntries: (dir: string) => FolderEntries,
    realpath: (file: string) => string,
  ) => string[];
}

// ponytail: matchFiles 는 내부 API 다. typescript 가 이 함수를 빼면 종료 코드 2(미지원)로 꺼진다
const NEEDED_FUNCTIONS: (keyof Typescript)[] = ["preProcessFile", "resolveModuleName", "matchFiles"];

export class UnsupportedError extends Error {}

function requireTypescript(): Typescript {
  try {
    return createRequire(import.meta.url)("typescript");
  } catch {
    throw new UnsupportedError("typescript 가 없어요");
  }
}

export function loadTypescript(): Typescript {
  const ts: Typescript = requireTypescript();
  const isSupported: boolean = NEEDED_FUNCTIONS.every(
    (name: keyof Typescript): boolean => typeof ts[name] === "function",
  );
  if (!isSupported) {
    throw new UnsupportedError("typescript 5.x 가 아니에요");
  }
  return ts;
}
