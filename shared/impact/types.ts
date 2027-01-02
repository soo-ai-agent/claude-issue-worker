import type { CompilerHost, CompilerOptions, ResolutionCache, Typescript } from "./typescript.ts";

export interface ModuleLookup {
  options: CompilerOptions;
  cache: ResolutionCache;
}

export interface PathAlias {
  head: string;
  tail: string;
  hasStar: boolean;
  targets: string[];
}

export interface ModuleConfig {
  dir: string;
  aliases: PathAlias[];
  files: Set<string>;
  references: string[];
  lookup: ModuleLookup;
  implementationLookup: ModuleLookup;
}

export interface Repo {
  ts: Typescript;
  root: string;
  files: Set<string>;
  host: CompilerHost;
  getConfig: (file: string) => ModuleConfig;
  workspaceNames: Set<string>;
  getDependencies: (dir: string) => Set<string>;
}

export type ImportTarget = { kind: "external" } | { kind: "missing" } | { kind: "file"; path: string };

export interface UnresolvedImport {
  from: string;
  spec: string;
}

export interface ImportScan {
  root: string;
  files: Set<string>;
  codeFiles: string[];
  importers: Map<string, Set<string>>;
  globalFiles: Set<string>;
  unresolved: UnresolvedImport[];
  edges: number;
  brokenConfigs: Set<string>;
  tsVersion: string;
}

export interface AffectedFile {
  path: string;
  hop: number;
  test: boolean;
}

export interface HopCount {
  hop: number;
  files: number;
  tests: number;
  total: number;
}

export type Coverage = "complete" | "truncated" | "partial";

export type SkipReason = "outside" | "untracked" | "unsupported" | "doc";

export interface SkippedPath {
  path: string;
  reason: SkipReason;
}

export interface Impact {
  changed: number;
  tracked: number;
  skipped: SkippedPath[];
  hops: HopCount[];
  total: number;
  tests: number;
  testsShown: number;
  files: AffectedFile[];
  others: number;
  hidden: number;
  coverage: Coverage;
  reasons: string[];
  offset: number;
  end: number;
  unresolved: UnresolvedImport[];
  unresolvedCount: number;
  scanned: number;
  edges: number;
  tsVersion: string;
}
