import { BRAIN_FOLDER } from "@/config/engine";
import type { BrainGraph } from "@/features/brain/types/brain-graph";
import type { GraphNode } from "@/features/brain/types/graph-node";
import { type LabelBox, pickFreeLabels, textWidthOf } from "@/features/brain/utils/graph-layout";
import type { Point } from "@/types/point";

// CSS 에 적은 data-color 규칙의 수와 같아야 한다
const COLOR_COUNT: number = 8;
const LABEL_COUNT: number = 15;

export function radiusOf(node: GraphNode): number {
  return 4 + Math.sqrt(node.degree) * 2.5;
}

export function folderLabel(folder: string): string {
  return folder === "" ? `${BRAIN_FOLDER}/ 바로 아래` : `${folder}/`;
}

export function colorOfFolder(folders: readonly string[], folder: string): string {
  return folder === "" ? "root" : String(folders.indexOf(folder) % COLOR_COUNT);
}

export function neighboursOf(graph: BrainGraph): Map<string, Set<string>> {
  const map: Map<string, Set<string>> = new Map(graph.nodes.map((node: GraphNode): [string, Set<string>] => [node.id, new Set([node.id])]));
  for (const edge of graph.edges) {
    map.get(edge.source)?.add(edge.target);
    map.get(edge.target)?.add(edge.source);
  }
  return map;
}

export function foldersOf(graph: BrainGraph): string[] {
  return [...new Set(graph.nodes.filter((node: GraphNode): boolean => !node.isGhost).map((node: GraphNode): string => node.folder))].sort();
}

export function hubIdOf(graph: BrainGraph): string | null {
  let hub: GraphNode | null = null;
  for (const node of graph.nodes) {
    if (!node.isGhost && node.degree > 0 && (hub === null || node.degree > hub.degree)) {
      hub = node;
    }
  }
  return hub?.id ?? null;
}

export function labelledOf(graph: BrainGraph, points: ReadonlyMap<string, Point>, hubId: string | null, size: number, hubSize: number): Set<string> {
  return pickFreeLabels(
    [...graph.nodes]
      .sort((left: GraphNode, right: GraphNode): number => right.degree - left.degree)
      .slice(0, LABEL_COUNT)
      .flatMap((node: GraphNode): LabelBox[] => {
        const point: Point | undefined = points.get(node.id);
        if (point === undefined) {
          return [];
        }
        const fontSize: number = node.id === hubId ? hubSize : size;
        return [{ id: node.id, x: point.x, y: point.y + radiusOf(node) + 12 - fontSize, width: textWidthOf(node.name, fontSize), height: fontSize * 1.3 }];
      }),
  );
}
