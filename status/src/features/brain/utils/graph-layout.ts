import type { GraphEdge } from "@/types/graph-edge";
import type { Point } from "@/types/point";

const LINKED_DISTANCE = 60;
const STEP_COUNT = 300;
const CENTER_PULL = 0.4;
const SMALLEST_GAP = 0.01;
const SMALLEST_START_RATIO = 0.2;
const LAST_STEP_MOVE = 0.5;
const MAX_FIT_SCALE = 3;
const FNV_START = 2166136261;
const FNV_PRIME = 16777619;
const LAST_NARROW_LETTER = "\u2e7f";
const NARROW_LETTER_RATIO = 0.6;

interface MovingNode {
  readonly id: string;
  x: number;
  y: number;
  forceX: number;
  forceY: number;
}

interface Spring {
  readonly source: MovingNode;
  readonly target: MovingNode;
}

function getTextHash(text: string): number {
  let hash = FNV_START;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, FNV_PRIME);
  }
  return hash >>> 0;
}

function makeStartNode(id: string, spread: number): MovingNode {
  const hash = getTextHash(id);
  const angleRatio = (hash & 0xffff) / 0x10000;
  const distanceRatio = (hash >>> 16) / 0x10000;
  const angle = angleRatio * Math.PI * 2;
  const distance = (SMALLEST_START_RATIO + distanceRatio * (1 - SMALLEST_START_RATIO)) * spread;
  return { id: id, x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, forceX: 0, forceY: 0 };
}

function makeSprings(nodes: readonly MovingNode[], edges: readonly GraphEdge[]): Spring[] {
  const nodeById = new Map(nodes.map((node): [string, MovingNode] => [node.id, node]));
  return edges.flatMap((edge): Spring[] => {
    const source = nodeById.get(edge.source);
    const target = nodeById.get(edge.target);
    return source === undefined || target === undefined ? [] : [{ source: source, target: target }];
  });
}

function addForce(node: MovingNode, forceX: number, forceY: number) {
  node.forceX += forceX;
  node.forceY += forceY;
}

function pushNodesApart(nodes: readonly MovingNode[]) {
  for (let left = 0; left < nodes.length; left += 1) {
    for (let right = left + 1; right < nodes.length; right += 1) {
      let gapX = nodes[left].x - nodes[right].x;
      let gapY = nodes[left].y - nodes[right].y;
      if (gapX === 0 && gapY === 0) {
        gapX = SMALLEST_GAP * (right - left);
        gapY = SMALLEST_GAP;
      }
      const push = (LINKED_DISTANCE * LINKED_DISTANCE) / (gapX * gapX + gapY * gapY);
      addForce(nodes[left], gapX * push, gapY * push);
      addForce(nodes[right], -gapX * push, -gapY * push);
    }
  }
}

function pullLinkedNodes(springs: readonly Spring[]) {
  for (const { source, target } of springs) {
    const gapX = source.x - target.x;
    const gapY = source.y - target.y;
    const distance = Math.sqrt(gapX * gapX + gapY * gapY) || SMALLEST_GAP;
    const pull = distance / LINKED_DISTANCE;
    addForce(source, -gapX * pull, -gapY * pull);
    addForce(target, gapX * pull, gapY * pull);
  }
}

function moveNodes(nodes: readonly MovingNode[], maxMove: number) {
  for (const node of nodes) {
    const forceX = node.forceX - node.x * CENTER_PULL;
    const forceY = node.forceY - node.y * CENTER_PULL;
    const strength = Math.sqrt(forceX * forceX + forceY * forceY);
    if (strength > 0) {
      const moveRatio = Math.min(strength, maxMove) / strength;
      node.x += forceX * moveRatio;
      node.y += forceY * moveRatio;
    }
    node.forceX = 0;
    node.forceY = 0;
  }
}

// ponytail: 노드 쌍을 모두 비교해 자리를 정하므로 노드가 300개를 넘으면 느려진다
export function layoutGraph(ids: readonly string[], edges: readonly GraphEdge[]): Map<string, Point> {
  const spread = LINKED_DISTANCE * Math.sqrt(ids.length + 1);
  const nodes = ids.map((id) => makeStartNode(id, spread));
  const springs = makeSprings(nodes, edges);
  const firstStepMove = spread / 4;
  for (let step = 0; step < STEP_COUNT; step += 1) {
    const maxMove = firstStepMove * (1 - step / STEP_COUNT) + LAST_STEP_MOVE;
    pushNodesApart(nodes);
    pullLinkedNodes(springs);
    moveNodes(nodes, maxMove);
  }
  return new Map(nodes.map((node): [string, Point] => [node.id, { x: node.x, y: node.y }]));
}

export function fitToBox(points: ReadonlyMap<string, Point>, width: number, height: number, padding: number): Map<string, Point> {
  const values: Point[] = [...points.values()];
  const left = Math.min(...values.map((point) => point.x));
  const right = Math.max(...values.map((point) => point.x));
  const top = Math.min(...values.map((point) => point.y));
  const bottom = Math.max(...values.map((point) => point.y));
  const pointsWidth = right - left || 1;
  const pointsHeight = bottom - top || 1;
  const scale = Math.min((width - padding * 2) / pointsWidth, (height - padding * 2) / pointsHeight, MAX_FIT_SCALE);
  const offsetX = width / 2 - ((left + right) / 2) * scale;
  const offsetY = height / 2 - ((top + bottom) / 2) * scale;
  return new Map([...points].map(([id, point]): [string, Point] => [
    id, { x: point.x * scale + offsetX, y: point.y * scale + offsetY },
  ]));
}

export interface LabelBox {
  readonly id: string;
  readonly centerX: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export function guessTextWidth(text: string, fontSize: number): number {
  let width = 0;
  for (const letter of text) {
    width += letter > LAST_NARROW_LETTER ? fontSize : fontSize * NARROW_LETTER_RATIO;
  }
  return width;
}

function hasOverlap(box: LabelBox, other: LabelBox): boolean {
  const isBeside = Math.abs(box.centerX - other.centerX) >= (box.width + other.width) / 2;
  const isBelow = box.top >= other.top + other.height;
  const isAbove = other.top >= box.top + box.height;
  return !isBeside && !isBelow && !isAbove;
}

export function pickFreeLabels(boxes: readonly LabelBox[]): Set<string> {
  const placed: LabelBox[] = [];
  for (const box of boxes) {
    if (!placed.some((other) => hasOverlap(box, other))) {
      placed.push(box);
    }
  }
  return new Set(placed.map((box) => box.id));
}
