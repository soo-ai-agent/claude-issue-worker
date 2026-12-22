/** 목록이 얼마나 온전한지입니다. 엔진(shared/impact.js)의 coverage 와 같은 낱말이에요. */
export enum ImpactCoverage {
  COMPLETE = "complete",
  TRUNCATED = "truncated",
  PARTIAL = "partial",
}

/** 바뀐 파일에서 몇 단계 떨어진 파일이 몇 개인지입니다. total 은 그 단계까지의 누적이에요. */
export interface ImpactHop {
  readonly hop: number;
  readonly files: number;
  readonly tests: number;
  readonly total: number;
}

export interface ImpactFile {
  readonly path: string;
  readonly hop: number;
  readonly test: boolean;
}

/** 엔진이 풀지 못한 import 입니다. from 파일의 spec 이 어디를 가리키는지 몰라요. */
export interface ImpactUnresolved {
  readonly from: string;
  readonly spec: string;
}

/**
 * 테스터가 PR 마다 기록 브랜치의 tests/pr-번호/impact.json 에 올리는 「영향 범위」입니다.
 * 숫자(total, tests, hops)는 늘 전체 기준이고 files 와 unresolved 만 제한까지 잘려요.
 */
export interface Impact {
  readonly sha: string;
  readonly changed: number;
  readonly tracked: number;
  readonly total: number;
  readonly tests: number;
  readonly hops: readonly ImpactHop[];
  readonly files: readonly ImpactFile[];
  readonly coverage: ImpactCoverage;
  readonly reasons: readonly string[];
  readonly unresolved: readonly ImpactUnresolved[];
  readonly unresolvedCount: number;
}

/** 한 단계와 그 단계에서 보여 줄 파일입니다. */
export interface ImpactGroup {
  readonly hop: ImpactHop;
  readonly files: readonly ImpactFile[];
}
