import { useMemo } from "react";

import type { BrainGraph } from "@/features/brain/types/brain-graph";
import { fitToBox, layoutGraph } from "@/features/brain/utils/graph-layout";
import { getFolderNames, findHubId, pickLabelledIds, groupNeighbours } from "@/features/brain/utils/graph-view";
import type { Point } from "@/types/point";

export const VIEW_WIDTH = 800;
export const VIEW_HEIGHT = 520;
const PADDING = 40;
// 이름표가 겹치는지 셈하는 [보통, 허브] 크기라 CSS 의 .label 글자 크기와 같아야 한다
const WIDE_LABEL_SIZES: readonly [number, number] = [12, 13];
const NARROW_LABEL_SIZES: readonly [number, number] = [26, 28];

export interface BrainGraphLayout {
  readonly points: ReadonlyMap<string, Point>;
  readonly neighbours: ReadonlyMap<string, ReadonlySet<string>>;
  readonly folders: readonly string[];
  readonly hubId: string | null;
  readonly labelledIds: ReadonlySet<string>;
  readonly hasGhosts: boolean;
  readonly hasWheel: boolean;
}

function hasMouse(): boolean {
  return typeof window.matchMedia !== "function" || window.matchMedia("(pointer: fine)").matches;
}

function isNarrowScreen(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(max-width: 600px)").matches;
}

export function useBrainGraph(graph: BrainGraph): BrainGraphLayout {
  const points = useMemo(() => {
    const ids = graph.nodes.map((node) => node.id);
    return fitToBox(layoutGraph(ids, graph.edges), VIEW_WIDTH, VIEW_HEIGHT, PADDING);
  }, [graph]);
  const neighbours = useMemo(() => groupNeighbours(graph), [graph]);
  const folders = useMemo(() => getFolderNames(graph), [graph]);
  const hubId = useMemo(() => findHubId(graph), [graph]);
  const [normalSize, hubSize] = isNarrowScreen() ? NARROW_LABEL_SIZES : WIDE_LABEL_SIZES;
  const labelledIds = useMemo(
    () => pickLabelledIds(graph, points, hubId, normalSize, hubSize),
    [graph, points, hubId, normalSize, hubSize],
  );
  return {
    points: points,
    neighbours: neighbours,
    folders: folders,
    hubId: hubId,
    labelledIds: labelledIds,
    hasGhosts: graph.nodes.some((node) => node.isGhost),
    hasWheel: hasMouse(),
  };
}
