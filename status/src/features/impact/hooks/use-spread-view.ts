import { useMemo } from "react";

import type { ImpactHop } from "@/features/impact/types/impact-hop";
import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImportGraph } from "@/features/impact/types/import-graph";
import type { RingDot } from "@/features/impact/types/ring-dot";
import type { RingLayout } from "@/features/impact/types/ring-layout";
import type { Spread } from "@/features/impact/types/spread";
import type { SpreadFile } from "@/features/impact/types/spread-file";
import { type CoverageBadge, COVERAGE_BADGE } from "@/features/impact/utils/coverage-badge";
import { layoutRings, spreadFrom } from "@/features/impact/utils/import-graph";
import { filesOfHop } from "@/features/impact/utils/ring-view";

// 그래프에 그리는 점의 한도. 넘으면 화면이 멈추지 않게 자르고, 잘랐다고 알린다
export const MAX_DOTS: number = 200;

/** 한 단계와 그 단계의 파일입니다. */
export interface HopGroup {
  readonly hop: ImpactHop;
  readonly files: readonly SpreadFile[];
}

/** 고른 파일에서 번지는 범위를 그릴 값입니다. */
export interface SpreadViewModel {
  readonly spread: Spread;
  readonly layout: RingLayout;
  // 가운데에 둔 파일이 표에 하나도 없다
  readonly isAllUnknown: boolean;
  // 가운데에 둔 파일이 모두 문서다. 엔진처럼 영향 범위를 따지지 않는다
  readonly isAllDocs: boolean;
  readonly badge: CoverageBadge;
  // 가장 먼 단계
  readonly farthest: number;
  // 그림을 낭독기에 읽어 줄 한 문장
  readonly summary: string;
  readonly hopGroups: readonly HopGroup[];
  // 그림에 테스트(세모)가 하나라도 있는지
  readonly hasTestDot: boolean;
}

/**
 * @param isStale - 표가 옛 커밋 것이거나 내가 import 를 고치는 중일 수 있는지. 그러면 「빠진 것 없음」이라고 단정하지 않습니다.
 */
export function useSpreadView(graph: ImportGraph, paths: readonly string[], isStale: boolean): SpreadViewModel {
  // 저장소 전체의 import 표를 따라가 배치하는 일이라 무겁다. 화면이 다시 그려질 때마다 되풀이하지 않게 표나 고른 파일이 바뀔 때만 한다
  const spread: Spread = useMemo((): Spread => spreadFrom(graph, paths), [graph, paths]);
  const layout: RingLayout = useMemo((): RingLayout => layoutRings(spread, MAX_DOTS), [spread]);
  const isAllUnknown: boolean = spread.starts.length === 0;
  const farthest: number = spread.hops.at(-1)?.hop ?? 0;
  return {
    spread: spread,
    layout: layout,
    isAllUnknown: isAllUnknown,
    isAllDocs: isAllUnknown && spread.docs.length === spread.unknown.length,
    badge: COVERAGE_BADGE[isStale ? ImpactCoverage.PARTIAL : spread.coverage],
    farthest: farthest,
    summary: `영향 범위 그래프. 고치는 파일 ${paths.length}개를 가져다 쓰는 파일 ${spread.total}개, 그중 테스트 ${spread.tests}개, 가장 먼 것은 ${farthest}단계.${isStale ? " 지금 코드와 다를 수 있어요." : ""}`,
    hopGroups: spread.hops.map((hop: ImpactHop): HopGroup => ({ hop: hop, files: filesOfHop(spread.files, hop.hop) })),
    hasTestDot: layout.dots.some((dot: RingDot): boolean => dot.test),
  };
}
