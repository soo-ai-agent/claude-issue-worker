import { useMemo } from "react";

import type { ImpactHop } from "@/features/impact/types/impact-hop";
import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImportGraph } from "@/features/impact/types/import-graph";
import type { RingDot } from "@/features/impact/types/ring-dot";
import type { RingLayout } from "@/features/impact/types/ring-layout";
import type { Spread } from "@/features/impact/types/spread";
import type { SpreadFile } from "@/features/impact/types/spread-file";
import { type CoverageBadge, COVERAGE_BADGE } from "@/features/impact/utils/coverage-badge";
import { layoutRings, makeSpread } from "@/features/impact/utils/import-graph";
import { filterFilesByHop } from "@/features/impact/utils/ring-view";

export const MAX_DOTS: number = 200;

export interface HopGroup {
  readonly hop: ImpactHop;
  readonly files: readonly SpreadFile[];
}

export interface SpreadViewModel {
  readonly spread: Spread;
  readonly layout: RingLayout;
  readonly isAllUnknown: boolean;
  readonly isAllDocs: boolean;
  readonly badge: CoverageBadge;
  readonly farthestHop: number;
  readonly summary: string;
  readonly hopGroups: readonly HopGroup[];
  readonly hasTestDot: boolean;
}

export function useSpreadView(graph: ImportGraph, paths: readonly string[], isOldTable: boolean): SpreadViewModel {
  const spread: Spread = useMemo((): Spread => makeSpread(graph, paths), [graph, paths]);
  const layout: RingLayout = useMemo((): RingLayout => layoutRings(spread, MAX_DOTS), [spread]);
  const isAllUnknown: boolean = spread.starts.length === 0;
  const farthestHop: number = spread.hops.at(-1)?.hop ?? 0;
  return {
    spread: spread,
    layout: layout,
    isAllUnknown: isAllUnknown,
    isAllDocs: isAllUnknown && spread.docs.length === spread.unknown.length,
    badge: COVERAGE_BADGE[isOldTable ? ImpactCoverage.PARTIAL : spread.coverage],
    farthestHop: farthestHop,
    summary: `영향 범위 그래프. 고치는 파일 ${paths.length}개를 가져다 쓰는 파일 ${spread.total}개, 그중 테스트 ${spread.tests}개, 가장 먼 것은 ${farthestHop}단계.${isOldTable ? " 지금 코드와 다를 수 있어요." : ""}`,
    hopGroups: spread.hops.map((hop: ImpactHop): HopGroup => ({ hop: hop, files: filterFilesByHop(spread.files, hop.hop) })),
    hasTestDot: layout.dots.some((dot: RingDot): boolean => dot.test),
  };
}
