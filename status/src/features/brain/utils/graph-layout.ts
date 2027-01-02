import type { GraphEdge, Point } from "@/types/shared";

export const VIEW_WIDTH: number = 800;
export const VIEW_HEIGHT: number = 520;
const VIEW_PADDING: number = 40;
const MAX_FIT_SCALE: number = 3;

const LINKED_DISTANCE: number = 60;
const STEP_COUNT: number = 300;
const CENTER_PULL: number = 0.4;
const SMALLEST_GAP: number = 0.01;
const SMALLEST_START_RATIO: number = 0.2;
const LAST_STEP_MOVE: number = 0.5;

interface MovingNode {
  id: string;
  x: number;
  y: number;
  forceX: number;
  forceY: number;
}

export interface LinkedPair<Node> {
  source: Node;
  target: Node;
}

// ponytail: 노드 쌍을 모두 비교해 자리를 정하므로 노드가 300개를 넘으면 느려진다
export function makeGraphLayout(ids: readonly string[], edges: readonly GraphEdge[]): Point[] {
  const spread: number = LINKED_DISTANCE * Math.sqrt(ids.length + 1);
  const nodes: MovingNode[] = ids.map((id: string): MovingNode => makeStartNode(id, spread));
  const linkedPairs: LinkedPair<MovingNode>[] = findLinkedPairs(nodes, edges);
  for (let step: number = 0; step < STEP_COUNT; step += 1) {
    const maxMove: number = (spread / 4) * (1 - step / STEP_COUNT) + LAST_STEP_MOVE;
    pushNodesApart(nodes);
    pullLinkedNodes(linkedPairs);
    moveNodes(nodes, maxMove);
  }
  return nodes.map(({ x, y }: MovingNode): Point => ({ x, y }));
}

function makeStartNode(id: string, spread: number): MovingNode {
  const hash: number = getTextHash(id);
  const angleRatio: number = (hash & 0xffff) / 0x10000;
  const distanceRatio: number = (hash >>> 16) / 0x10000;
  const angle: number = angleRatio * Math.PI * 2;
  const distance: number = (SMALLEST_START_RATIO + distanceRatio * (1 - SMALLEST_START_RATIO)) * spread;
  return { id, x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, forceX: 0, forceY: 0 };
}

const FNV_OFFSET_BASIS: number = 2166136261;
const FNV_PRIME: number = 16777619;

function getTextHash(text: string): number {
  let hash: number = FNV_OFFSET_BASIS;
  for (let index: number = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, FNV_PRIME);
  }
  return hash >>> 0;
}

export function findLinkedPairs<Node extends { id: string }>(nodes: readonly Node[], edges: readonly GraphEdge[]): LinkedPair<Node>[] {
  const pairs: LinkedPair<Node>[] = [];
  for (const edge of edges) {
    const source: Node | undefined = nodes.find((node: Node): boolean => node.id === edge.source);
    const target: Node | undefined = nodes.find((node: Node): boolean => node.id === edge.target);
    if (source !== undefined && target !== undefined) {
      pairs.push({ source, target });
    }
  }
  return pairs;
}

function pushNodesApart(nodes: readonly MovingNode[]): void {
  for (let left: number = 0; left < nodes.length; left += 1) {
    for (let right: number = left + 1; right < nodes.length; right += 1) {
      let gapX: number = nodes[left].x - nodes[right].x;
      let gapY: number = nodes[left].y - nodes[right].y;
      if (gapX === 0 && gapY === 0) {
        gapX = SMALLEST_GAP * (right - left);
        gapY = SMALLEST_GAP;
      }
      const pushForce: number = (LINKED_DISTANCE * LINKED_DISTANCE) / (gapX * gapX + gapY * gapY);
      nodes[left].forceX += gapX * pushForce;
      nodes[left].forceY += gapY * pushForce;
      nodes[right].forceX -= gapX * pushForce;
      nodes[right].forceY -= gapY * pushForce;
    }
  }
}

function pullLinkedNodes(linkedPairs: readonly LinkedPair<MovingNode>[]): void {
  for (const { source, target } of linkedPairs) {
    const gapX: number = source.x - target.x;
    const gapY: number = source.y - target.y;
    const distance: number = Math.sqrt(gapX * gapX + gapY * gapY) || SMALLEST_GAP;
    const pullForce: number = distance / LINKED_DISTANCE;
    source.forceX -= gapX * pullForce;
    source.forceY -= gapY * pullForce;
    target.forceX += gapX * pullForce;
    target.forceY += gapY * pullForce;
  }
}

function moveNodes(nodes: readonly MovingNode[], maxMove: number): void {
  for (const node of nodes) {
    const forceX: number = node.forceX - node.x * CENTER_PULL;
    const forceY: number = node.forceY - node.y * CENTER_PULL;
    const strength: number = Math.sqrt(forceX * forceX + forceY * forceY);
    if (strength > 0) {
      const moveRatio: number = Math.min(strength, maxMove) / strength;
      node.x += forceX * moveRatio;
      node.y += forceY * moveRatio;
    }
    node.forceX = 0;
    node.forceY = 0;
  }
}

export function fitToView(points: readonly Point[]): Point[] {
  const allX: number[] = points.map((point: Point): number => point.x);
  const allY: number[] = points.map((point: Point): number => point.y);
  const left: number = Math.min(...allX);
  const right: number = Math.max(...allX);
  const top: number = Math.min(...allY);
  const bottom: number = Math.max(...allY);

  const widthScale: number = (VIEW_WIDTH - VIEW_PADDING * 2) / (right - left || 1);
  const heightScale: number = (VIEW_HEIGHT - VIEW_PADDING * 2) / (bottom - top || 1);
  const scale: number = Math.min(widthScale, heightScale, MAX_FIT_SCALE);
  const moveX: number = VIEW_WIDTH / 2 - ((left + right) / 2) * scale;
  const moveY: number = VIEW_HEIGHT / 2 - ((top + bottom) / 2) * scale;

  return points.map(({ x, y }: Point): Point => ({ x: x * scale + moveX, y: y * scale + moveY }));
}
