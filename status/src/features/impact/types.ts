export enum ImpactCoverage {
  COMPLETE = "complete",
  TRUNCATED = "truncated",
  PARTIAL = "partial",
}

export interface ImpactFile {
  path: string;
  hop: number;
  test: boolean;
}

export interface ImpactGroup {
  hop: ImpactHop;
  files: ImpactFile[];
}

export interface ImpactHop {
  hop: number;
  files: number;
  tests: number;
  total: number;
}

export interface ImpactUnresolved {
  from: string;
  spec: string;
}

export interface Impact {
  sha: string;
  changed: number;
  tracked: number;
  total: number;
  tests: number;
  hops: ImpactHop[];
  files: ImpactFile[];
  coverage: ImpactCoverage;
  reasons: string[];
  unresolved: ImpactUnresolved[];
  unresolvedCount: number;
}

export type FileIndex = number;

export interface ImportGraph {
  sha: string;
  tooLarge: boolean;
  files: string[];
  importers: FileIndex[][];
  tests: Set<FileIndex>;
  ambient: Set<FileIndex>;
  unresolved: Map<FileIndex, number>;
  hidden: number;
  brokenConfigs: number;
  unparsed: number;
  scanned: number;
}

export interface RingDot {
  path: string;
  hop: number;
  test: boolean;
  x: number;
  y: number;
}

export interface RingLayout {
  dots: RingDot[];
  lines: RingLine[];
  rings: Ring[];
  halfSize: number;
  omittedCount: number;
  firstOmittedHop: { hop: number; isPartial: boolean } | null;
}

export interface RingLine {
  from: string;
  to: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Ring {
  hop: number;
  radius: number;
}

export interface SpreadFile extends ImpactFile {
  via: string;
}

export interface Spread {
  starts: string[];
  unknown: string[];
  docs: string[];
  files: SpreadFile[];
  hops: ImpactHop[];
  total: number;
  tests: number;
  coverage: ImpactCoverage;
  reasons: string[];
}
