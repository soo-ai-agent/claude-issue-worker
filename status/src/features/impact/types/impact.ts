import type { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImpactFile } from "@/features/impact/types/impact-file";
import type { ImpactHop } from "@/features/impact/types/impact-hop";
import type { ImpactUnresolved } from "@/features/impact/types/impact-unresolved";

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
