import { sortByLinkCount } from "@/features/brain/utils/graph";
import type { GraphNode } from "@/features/brain/types/graph-node";
import type { Point } from "@/types/point";

const MAX_LABELS: number = 15;
const LAST_NARROW_LETTER: string = "\u2e7f";

interface LabelBox {
  id: string;
  centerX: number;
  top: number;
  width: number;
  height: number;
}

export function pickLabelledIds(nodes: readonly GraphNode[], points: Map<string, Point>, hubId: string | undefined): Set<string> {
  // brain-graph.module.css 의 .label 글자 크기와 같아야 한다
  const isNarrowScreen: boolean = window.matchMedia("(max-width: 600px)").matches;
  const normalSize: number = isNarrowScreen ? 26 : 12;
  const hubSize: number = isNarrowScreen ? 28 : 13;

  const boxes: LabelBox[] = [];
  for (const node of sortByLinkCount(nodes).slice(0, MAX_LABELS)) {
    const point: Point | undefined = points.get(node.id);
    if (point !== undefined) {
      const fontSize: number = node.id === hubId ? hubSize : normalSize;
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
  let width: number = 0;
  for (const letter of text) {
    const isNarrowLetter: boolean = letter <= LAST_NARROW_LETTER;
    width += isNarrowLetter ? fontSize * 0.6 : fontSize;
  }
  return width;
}

export function pickFreeLabels(boxes: readonly LabelBox[]): Set<string> {
  const placed: LabelBox[] = [];
  for (const box of boxes) {
    if (!placed.some((other: LabelBox): boolean => hasOverlap(box, other))) {
      placed.push(box);
    }
  }
  return new Set(placed.map((box: LabelBox): string => box.id));
}

function hasOverlap(box: LabelBox, other: LabelBox): boolean {
  const isBeside: boolean = Math.abs(box.centerX - other.centerX) >= (box.width + other.width) / 2;
  const isBelow: boolean = box.top >= other.top + other.height;
  const isAbove: boolean = other.top >= box.top + box.height;
  return !isBeside && !isBelow && !isAbove;
}
