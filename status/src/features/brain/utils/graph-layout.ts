// 그래프의 점(노트)을 놓을 자리를 계산한다
import type { GraphEdge, Point } from "@/types/shared";

export const VIEW_WIDTH = 800;
export const VIEW_HEIGHT = 520;
const VIEW_PADDING = 40;
const MAX_FIT_SCALE = 3;

const LINKED_DISTANCE = 60;
const STEP_COUNT = 300;
const CENTER_PULL = 0.4;
const SMALLEST_GAP = 0.01;
const SMALLEST_START_RATIO = 0.2;
const LAST_STEP_MOVE = 0.5;

interface MovingNode {
  id: string;
  x: number;
  y: number;
  forceX: number;
  forceY: number;
}

// 선으로 이은 두 점
interface LinkedPair {
  source: MovingNode;
  target: MovingNode;
}

// 점끼리는 서로 밀고, 선으로 이은 점끼리는 당기게 해서 조금씩 옮기면 이어진 노트끼리 모인다
// ponytail: 노드 쌍을 모두 비교해 자리를 정하므로 노드가 300개를 넘으면 느려진다
export function layoutGraph(ids: string[], edges: GraphEdge[]): Map<string, Point> {
  const spread = LINKED_DISTANCE * Math.sqrt(ids.length + 1);
  const nodes = ids.map((id) => makeStartNode(id, spread));
  const linkedPairs = findLinkedPairs(nodes, edges);
  for (let step = 0; step < STEP_COUNT; step += 1) {
    // 처음에는 크게, 갈수록 조금씩 옮겨야 자리가 가라앉는다
    const maxMove = (spread / 4) * (1 - step / STEP_COUNT) + LAST_STEP_MOVE;
    pushNodesApart(nodes);
    pullLinkedNodes(linkedPairs);
    moveNodes(nodes, maxMove);
  }
  return new Map(nodes.map((node) => [node.id, { x: node.x, y: node.y }]));
}

// 같은 노트는 늘 같은 자리에서 시작하도록, 무작위 대신 id 로 만든 숫자로 처음 자리를 정한다
function makeStartNode(id: string, spread: number): MovingNode {
  const hash = getTextHash(id);
  const angleRatio = (hash & 0xffff) / 0x10000;
  const distanceRatio = (hash >>> 16) / 0x10000;
  const angle = angleRatio * Math.PI * 2;
  const distance = (SMALLEST_START_RATIO + distanceRatio * (1 - SMALLEST_START_RATIO)) * spread;
  return { id, x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, forceX: 0, forceY: 0 };
}

// 글을 숫자 하나로 바꾼다. 널리 쓰는 FNV-1a 방식이고, 두 숫자는 그 방식이 정한 값이다
function getTextHash(text: string): number {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function findLinkedPairs(nodes: MovingNode[], edges: GraphEdge[]): LinkedPair[] {
  const pairs: LinkedPair[] = [];
  for (const edge of edges) {
    const source = nodes.find((node) => node.id === edge.source);
    const target = nodes.find((node) => node.id === edge.target);
    if (source !== undefined && target !== undefined) {
      pairs.push({ source, target });
    }
  }
  return pairs;
}

function pushNodesApart(nodes: MovingNode[]) {
  for (let left = 0; left < nodes.length; left += 1) {
    for (let right = left + 1; right < nodes.length; right += 1) {
      let gapX = nodes[left].x - nodes[right].x;
      let gapY = nodes[left].y - nodes[right].y;
      if (gapX === 0 && gapY === 0) {
        gapX = SMALLEST_GAP * (right - left);
        gapY = SMALLEST_GAP;
      }
      const push = (LINKED_DISTANCE * LINKED_DISTANCE) / (gapX * gapX + gapY * gapY);
      nodes[left].forceX += gapX * push;
      nodes[left].forceY += gapY * push;
      nodes[right].forceX -= gapX * push;
      nodes[right].forceY -= gapY * push;
    }
  }
}

function pullLinkedNodes(linkedPairs: LinkedPair[]) {
  for (const { source, target } of linkedPairs) {
    const gapX = source.x - target.x;
    const gapY = source.y - target.y;
    const distance = Math.sqrt(gapX * gapX + gapY * gapY) || SMALLEST_GAP;
    const pull = distance / LINKED_DISTANCE;
    source.forceX -= gapX * pull;
    source.forceY -= gapY * pull;
    target.forceX += gapX * pull;
    target.forceY += gapY * pull;
  }
}

function moveNodes(nodes: MovingNode[], maxMove: number) {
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

// 점이 모두 그림 칸 안에 들어오게 크기를 맞추고 가운데로 옮긴다
export function fitToView(points: Map<string, Point>): Map<string, Point> {
  const allX = [...points.values()].map((point) => point.x);
  const allY = [...points.values()].map((point) => point.y);
  const left = Math.min(...allX);
  const right = Math.max(...allX);
  const top = Math.min(...allY);
  const bottom = Math.max(...allY);

  const widthScale = (VIEW_WIDTH - VIEW_PADDING * 2) / (right - left || 1);
  const heightScale = (VIEW_HEIGHT - VIEW_PADDING * 2) / (bottom - top || 1);
  const scale = Math.min(widthScale, heightScale, MAX_FIT_SCALE);
  const moveX = VIEW_WIDTH / 2 - ((left + right) / 2) * scale;
  const moveY = VIEW_HEIGHT / 2 - ((top + bottom) / 2) * scale;

  const fitted = new Map<string, Point>();
  for (const [id, point] of points) {
    fitted.set(id, { x: point.x * scale + moveX, y: point.y * scale + moveY });
  }
  return fitted;
}
