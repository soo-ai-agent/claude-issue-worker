import { useMemo } from "react";

import type { BrainGraph } from "@/features/brain/types/brain-graph";
import type { GraphNode } from "@/features/brain/types/graph-node";
import { fitToBox, layoutGraph } from "@/features/brain/utils/graph-layout";
import { foldersOf, hubIdOf, labelledOf, neighboursOf } from "@/features/brain/utils/graph-view";
import type { Point } from "@/types/point";

export const VIEW_WIDTH: number = 800;
export const VIEW_HEIGHT: number = 520;
const PADDING: number = 40;
// 이름표가 겹치는지 셈하는 [보통, 허브] 크기라 CSS 의 .label 글자 크기와 같아야 한다
const LABEL_SIZES: readonly [number, number] = [12, 13];
const NARROW_LABEL_SIZES: readonly [number, number] = [26, 28];

export interface BrainGraphLayout {
  readonly points: ReadonlyMap<string, Point>;
  readonly neighbours: ReadonlyMap<string, ReadonlySet<string>>;
  readonly folders: readonly string[];
  readonly hubId: string | null;
  readonly labelled: ReadonlySet<string>;
  readonly hasGhosts: boolean;
  readonly hasWheel: boolean;
}

function readHasWheel(): boolean {
  return typeof window.matchMedia !== "function" || window.matchMedia("(pointer: fine)").matches;
}

function readLabelSizes(): readonly [number, number] {
  return typeof window.matchMedia === "function" && window.matchMedia("(max-width: 600px)").matches ? NARROW_LABEL_SIZES : LABEL_SIZES;
}

export function useBrainGraph(graph: BrainGraph): BrainGraphLayout {
  const points: Map<string, Point> = useMemo(
    (): Map<string, Point> => fitToBox(layoutGraph(graph.nodes.map((node: GraphNode): string => node.id), graph.edges), VIEW_WIDTH, VIEW_HEIGHT, PADDING),
    [graph],
  );
  const neighbours: Map<string, Set<string>> = useMemo((): Map<string, Set<string>> => neighboursOf(graph), [graph]);
  const folders: string[] = useMemo((): string[] => foldersOf(graph), [graph]);
  const hubId: string | null = useMemo((): string | null => hubIdOf(graph), [graph]);
  const [size, hubSize]: readonly [number, number] = readLabelSizes();
  const labelled: Set<string> = useMemo((): Set<string> => labelledOf(graph, points, hubId, size, hubSize), [graph, points, hubId, size, hubSize]);
  return {
    points: points,
    neighbours: neighbours,
    folders: folders,
    hubId: hubId,
    labelled: labelled,
    hasGhosts: graph.nodes.some((node: GraphNode): boolean => node.isGhost),
    hasWheel: readHasWheel(),
  };
}
