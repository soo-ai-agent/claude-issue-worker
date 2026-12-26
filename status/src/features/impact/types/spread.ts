import type { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImpactHop } from "@/features/impact/types/impact-hop";
import type { SpreadFile } from "@/features/impact/types/spread-file";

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
