import { BRAIN_FOLDER } from "@/config/engine";
import type { BrainGraph } from "@/features/brain/types/brain-graph";
import type { GraphNode } from "@/features/brain/types/graph-node";
import { type LabelBox, pickFreeLabels, guessTextWidth } from "@/features/brain/utils/graph-layout";
import type { Point } from "@/types/point";

// CSS 에 적은 data-color 규칙의 수와 같아야 한다
const COLOR_COUNT: number = 8;
const LABEL_COUNT: number = 15;

export function getNodeRadius(node: GraphNode): number {
  return 4 + Math.sqrt(node.linkCount) * 2.5;
}

export function getFolderLabel(folder: string): string {
  return folder === "" ? `${BRAIN_FOLDER}/ 바로 아래` : `${folder}/`;
}

export function getFolderColor(folders: readonly string[], folder: string): string {
  return folder === "" ? "root" : String(folders.indexOf(folder) % COLOR_COUNT);
}

export function groupNeighbours(graph: BrainGraph): Map<string, Set<string>> {
  const neighboursById: Map<string, Set<string>> = new Map(graph.nodes.map((node: GraphNode): [string, Set<string>] => [node.id, new Set([node.id])]));
  for (const edge of graph.edges) {
    neighboursById.get(edge.source)?.add(edge.target);
    neighboursById.get(edge.target)?.add(edge.source);
  }
  return neighboursById;
}

export function getFolderNames(graph: BrainGraph): string[] {
  return [...new Set(graph.nodes.filter((node: GraphNode): boolean => !node.isGhost).map((node: GraphNode): string => node.folder))].sort();
}

export function findHubId(graph: BrainGraph): string | null {
  let hub: GraphNode | null = null;
  for (const node of graph.nodes) {
    if (!node.isGhost && node.linkCount > 0 && (hub === null || node.linkCount > hub.linkCount)) {
      hub = node;
    }
  }
  return hub?.id ?? null;
}

export function pickLabelledIds(graph: BrainGraph, points: ReadonlyMap<string, Point>, hubId: string | null, normalSize: number, hubSize: number): Set<string> {
  return pickFreeLabels(
    [...graph.nodes]
      .sort((left: GraphNode, right: GraphNode): number => right.linkCount - left.linkCount)
      .slice(0, LABEL_COUNT)
      .flatMap((node: GraphNode): LabelBox[] => {
        const point: Point | undefined = points.get(node.id);
        if (point === undefined) {
          return [];
        }
        const fontSize: number = node.id === hubId ? hubSize : normalSize;
        return [{ id: node.id, centerX: point.x, top: point.y + getNodeRadius(node) + 12 - fontSize, width: guessTextWidth(node.name, fontSize), height: fontSize * 1.3 }];
      }),
  );
}
