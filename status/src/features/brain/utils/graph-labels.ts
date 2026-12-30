import { sortByLinkCount } from "@/features/brain/utils/graph";
import type { GraphNode } from "@/features/brain/types";
import type { Point } from "@/types/shared";

const MAX_LABELS = 15;

interface LabelBox {
  id: string;
  centerX: number;
  top: number;
  width: number;
  height: number;
}

export function pickLabelledIds(
  nodes: GraphNode[],
  points: Map<string, Point>,
  hubId: string | undefined,
): Set<string> {
  // brain-graph.module.css 의 .label 글자 크기와 같아야 한다
  const isNarrowScreen = window.matchMedia("(max-width: 600px)").matches;
  const normalSize = isNarrowScreen ? 26 : 12;
  const hubSize = isNarrowScreen ? 28 : 13;

  const boxes: LabelBox[] = [];
  for (const node of sortByLinkCount(nodes).slice(0, MAX_LABELS)) {
    const point = points.get(node.id);
    if (point !== undefined) {
      const fontSize = node.id === hubId ? hubSize : normalSize;
      boxes.push({
        id: node.id,
        centerX: point.x,
        top: getLabelY(node, point) - fontSize,
        width: guessTextWidth(node.name, fontSize),
        height: fontSize * 1.3,
      });
    }
  }
  return pickFreeLabels(boxes);
}

export function getNodeRadius(node: GraphNode): number {
  return 4 + Math.sqrt(node.linkCount) * 2.5;
}

export function getLabelY(node: GraphNode, point: Point): number {
  return point.y + getNodeRadius(node) + 12;
}

export function guessTextWidth(text: string, fontSize: number): number {
  let width = 0;
  for (const letter of text) {
    // "\u2e7f" 까지는 영문처럼 폭이 좁고, 그 뒤의 한글과 한자는 넓다
    const isNarrowLetter = letter <= "\u2e7f";
    width += isNarrowLetter ? fontSize * 0.6 : fontSize;
  }
  return width;
}

export function pickFreeLabels(boxes: LabelBox[]): Set<string> {
  const placed: LabelBox[] = [];
  for (const box of boxes) {
    if (!placed.some((other) => hasOverlap(box, other))) {
      placed.push(box);
    }
  }
  return new Set(placed.map((box) => box.id));
}

function hasOverlap(box: LabelBox, other: LabelBox): boolean {
  const isBeside = Math.abs(box.centerX - other.centerX) >= (box.width + other.width) / 2;
  const isBelow = box.top >= other.top + other.height;
  const isAbove = other.top >= box.top + box.height;
  return !isBeside && !isBelow && !isAbove;
}
