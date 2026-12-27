// 영향 받는 파일을 다 찾았는지. truncated 는 목록만 잘린 것, partial 은 못 찾은 것이 있을 수 있는 것이다
export enum ImpactCoverage {
  COMPLETE = "complete",
  TRUNCATED = "truncated",
  PARTIAL = "partial",
}

export interface ImpactFile {
  path: string;
  // 고친 파일에서 몇 단계를 거쳐 닿는지. 바로 가져다 쓰는 파일이 1 이다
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
  // 이 단계까지 더한 파일 수
  total: number;
}

export interface ImpactUnresolved {
  from: string;
  spec: string;
}

// 엔진이 PR 마다 계산해 둔 영향 범위(impact.json)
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

// 저장소의 import 표. files 말고는 파일을 이름 대신 files 의 몇 번째인지로 적는다
export interface ImportGraph {
  sha: string;
  tooLarge: boolean;
  files: string[];
  // 파일마다 그 파일을 가져다 쓰는 파일들
  importers: number[][];
  tests: Set<number>;
  // import 하지 않아도 쓰이는 전역 선언 파일
  ambient: Set<number>;
  // 파일마다 어디를 가리키는지 풀지 못한 import 의 수
  unresolved: Map<number, number>;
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
  // 점이 너무 많아 그리지 못한 첫 단계. 다 그렸으면 null 이다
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
  // 어느 파일을 거쳐 닿았는지
  via: string;
}

// 고친 파일에서 시작해 표를 따라가며 화면에서 계산한 영향 범위
export interface Spread {
  starts: string[];
  // 표에 없는 파일
  unknown: string[];
  // 표에 없는 파일 가운데 문서
  docs: string[];
  files: SpreadFile[];
  hops: ImpactHop[];
  total: number;
  tests: number;
  coverage: ImpactCoverage;
  reasons: string[];
}
