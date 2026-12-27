import { useMemo } from "react";

import type { ImpactHop } from "@/features/impact/types/impact-hop";
import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImportGraph } from "@/features/impact/types/import-graph";
import type { RingLayout } from "@/features/impact/types/ring-layout";
import type { Spread } from "@/features/impact/types/spread";
import type { SpreadFile } from "@/features/impact/types/spread-file";
import { type CoverageBadge, COVERAGE_BADGE } from "@/features/impact/utils/coverage-badge";
import { makeSpread } from "@/features/impact/utils/import-graph";
import { layoutRings } from "@/features/impact/utils/ring-layout";
import { filterFilesByHop } from "@/features/impact/utils/ring-view";

export const MAX_DOTS = 200;

export interface HopGroup {
  hop: ImpactHop;
  files: SpreadFile[];
}

export interface SpreadViewModel {
  spread: Spread;
  layout: RingLayout;
  isAllUnknown: boolean;
  isAllDocs: boolean;
  badge: CoverageBadge;
  farthestHop: number;
  summary: string;
  hopGroups: HopGroup[];
  hasTestDot: boolean;
}

export function useSpreadView(
  graph: ImportGraph,
  paths: string[],
  isOldTable: boolean,
): SpreadViewModel {
  const spread = useMemo(() => makeSpread(graph, paths), [graph, paths]);
  const layout = useMemo(() => layoutRings(spread, MAX_DOTS), [spread]);
  const isAllUnknown = spread.starts.length === 0;
  const farthestHop = spread.hops.at(-1)?.hop ?? 0;
  const oldTableNote = isOldTable ? " 지금 코드와 다를 수 있어요." : "";
  return {
    spread,
    layout,
    isAllUnknown,
    isAllDocs: isAllUnknown && spread.docs.length === spread.unknown.length,
    badge: COVERAGE_BADGE[isOldTable ? ImpactCoverage.PARTIAL : spread.coverage],
    farthestHop,
    summary: `영향 범위 그래프. 고치는 파일 ${paths.length}개를 가져다 쓰는 파일 ${spread.total}개, 그중 테스트 ${spread.tests}개, 가장 먼 것은 ${farthestHop}단계.${oldTableNote}`,
    hopGroups: spread.hops.map((hop): HopGroup => ({
      hop,
      files: filterFilesByHop(spread.files, hop.hop),
    })),
    hasTestDot: layout.dots.some((dot) => dot.test),
  };
}
