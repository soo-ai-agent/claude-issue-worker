import { BRAIN_FOLDER } from "@/config/engine";
import type { BrainGraph } from "@/features/brain/types/brain-graph";
import type { GraphNode } from "@/features/brain/types/graph-node";
import { type LabelBox, pickFreeLabels, guessTextWidth } from "@/features/brain/utils/graph-layout";
import type { Point } from "@/types/point";

// CSS 에 적은 data-color 규칙의 수와 같아야 한다
const COLOR_COUNT: number = 8;
const LABEL_COUNT: number = 15;
const LABEL_GAP: number = 12;
const LABEL_HEIGHT_RATIO: number = 1.3;
const SMALLEST_NODE_RADIUS: number = 4;
const RADIUS_GROWTH: number = 2.5;

export function getNodeRadius(node: GraphNode): number {
  return SMALLEST_NODE_RADIUS + Math.sqrt(node.linkCount) * RADIUS_GROWTH;
}

export function getLabelY(node: GraphNode, point: Point): number {
  return point.y + getNodeRadius(node) + LABEL_GAP;
}

export function getFolderLabel(folder: string): string {
  return folder === "" ? `${BRAIN_FOLDER}/ 바로 아래` : `${folder}/`;
}

export function getFolderColor(folders: readonly string[], folder: string): string {
  return folder === "" ? "root" : String(folders.indexOf(folder) % COLOR_COUNT);
}

export function groupNeighbours(graph: BrainGraph): Map<string, Set<string>> {
  const neighboursById: Map<string, Set<string>> = new Map();
  for (const node of graph.nodes) {
    neighboursById.set(node.id, new Set([node.id]));
  }
  for (const edge of graph.edges) {
    neighboursById.get(edge.source)?.add(edge.target);
    neighboursById.get(edge.target)?.add(edge.source);
  }
  return neighboursById;
}

export function getFolderNames(graph: BrainGraph): string[] {
  const notes: GraphNode[] = graph.nodes.filter((node: GraphNode): boolean => !node.isGhost);
  return [...new Set(notes.map((note: GraphNode): string => note.folder))].sort();
}

function sortByLinkCount(nodes: readonly GraphNode[]): GraphNode[] {
  return nodes.toSorted((left: GraphNode, right: GraphNode): number => right.linkCount - left.linkCount);
}

export function findHubId(graph: BrainGraph): string | null {
  return sortByLinkCount(graph.nodes).find((node: GraphNode): boolean => !node.isGhost && node.linkCount > 0)?.id ?? null;
}

function makeLabelBox(node: GraphNode, point: Point, fontSize: number): LabelBox {
  return {
    id: node.id,
    centerX: point.x,
    top: getLabelY(node, point) - fontSize,
    width: guessTextWidth(node.name, fontSize),
    height: fontSize * LABEL_HEIGHT_RATIO,
  };
}

export function pickLabelledIds(graph: BrainGraph, points: ReadonlyMap<string, Point>, hubId: string | null, normalSize: number, hubSize: number): Set<string> {
  const boxes: LabelBox[] = [];
  for (const node of sortByLinkCount(graph.nodes).slice(0, LABEL_COUNT)) {
    const point: Point | undefined = points.get(node.id);
    if (point !== undefined) {
      boxes.push(makeLabelBox(node, point, node.id === hubId ? hubSize : normalSize));
    }
  }
  return pickFreeLabels(boxes);
}
