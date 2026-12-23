import type { ImpactCoverage, ImpactFile, ImpactHop } from "@/features/impact/types/impact";

/**
 * 저장소 전체의 「누가 누구를 import 하나」 표입니다. 테스터가 PR 마다 기록 브랜치의 tests/pr-번호/graph.json 에 올려요
 * (엔진 shared/impact.js 의 graph). 파일은 번호로 가리켜요: importers[i] 는 files[i] 를 가져다 쓰는 파일들의 번호예요.
 */
export interface ImportGraph {
  // 이 표를 만든 때의 커밋
  readonly sha: string;
  // 저장소가 너무 커서 엔진이 표를 싣지 않았으면 true. 그때 files 는 비어 있어요
  readonly tooLarge: boolean;
  // JS/TS 파일과, JS/TS 가 아니어도 누가 import 한 파일. 여기 없는 파일은 「알 수 없음」이에요
  readonly files: readonly string[];
  readonly importers: readonly (readonly number[])[];
  readonly tests: ReadonlySet<number>;
  // import 없이도 쓰이는 전역 선언 파일
  readonly ambient: ReadonlySet<number>;
  // 파일 번호 → 그 파일에서 풀지 못한 import 수
  readonly unresolved: ReadonlyMap<number, number>;
  // 이름이 위험해 싣지 않은 파일 수
  readonly hidden: number;
  readonly brokenConfigs: number;
  // 안의 import 를 읽지 못하는 파일(.vue .svelte .astro .mdx) 수
  readonly unparsed: number;
  // 엔진이 훑은 JS/TS 파일 수
  readonly scanned: number;
}

/** 영향 받는 파일 하나입니다. via 는 한 단계 앞에서 이 파일로 이어진 파일이에요(그래프의 선). */
export interface SpreadFile extends ImpactFile {
  readonly via: string;
}

/** 고른 파일에서 거꾸로 퍼져 나간 영향 범위입니다. */
export interface Spread {
  // 표에 있어 따라간 출발 파일
  readonly starts: readonly string[];
  // 표에 없어 따라가지 못한 출발 파일(알 수 없음)
  readonly unknown: readonly string[];
  // 그 가운데 문서(.md, .txt). 코드로 이어지지 않는다고 보고 coverage 를 낮추지 않아요
  readonly docs: readonly string[];
  readonly files: readonly SpreadFile[];
  readonly hops: readonly ImpactHop[];
  readonly total: number;
  readonly tests: number;
  // 다 찾았는지. 여기서는 complete 아니면 partial 이에요. 화면이 그릴 때 자르면 화면이 따로 알려요
  readonly coverage: ImpactCoverage;
  readonly reasons: readonly string[];
}

/** 그래프의 점 하나입니다. hop 0 은 출발 파일이에요. */
export interface RingDot {
  readonly path: string;
  readonly hop: number;
  readonly test: boolean;
  readonly x: number;
  readonly y: number;
}

export interface RingLine {
  readonly from: string;
  readonly to: string;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

/** 단계마다 한 겹씩 둥글게 놓은 배치입니다. 좌표의 원점은 그림의 가운데예요. */
export interface RingLayout {
  readonly dots: readonly RingDot[];
  readonly lines: readonly RingLine[];
  // 단계별 원의 반지름. 그린 단계만 있어요
  readonly rings: readonly { readonly hop: number; readonly radius: number }[];
  // 그림의 한 변 길이의 절반
  readonly half: number;
  // 한도 때문에 그리지 않은 영향 파일 수
  readonly omitted: number;
  // 그림에서 빠지기 시작한 단계. 그 단계의 일부는 그렸으면 isPartial 이 true. 빠진 것이 없으면 null
  readonly omittedFrom: { readonly hop: number; readonly isPartial: boolean } | null;
}
