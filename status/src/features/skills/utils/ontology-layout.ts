// 그래프의 점을 어디에 둘지 정한다. 상위 용어를 위층에 두고, 스킬은 맞는 용어를 둘러싼 고리에 늘어놓는다
import { EdgeKind, NodeKind, type OntologyGraphData } from "@/features/skills/utils/ontology-graph";
import type { Point } from "@/types/shared";

export const TERM_RADIUS = 9;
export const SKILL_RADIUS = 4;

const PADDING = 40;
const ROW_GAP = 70;
const COLUMN_GAP = 36;
const LABEL_GAP = 14;

// 스킬이 없는 용어의 고리 크기. 이름을 적을 자리만큼 둔다
const EMPTY_RING_RADIUS = TERM_RADIUS + 16;
const SMALLEST_RING_RADIUS = 30;
const RING_SPACE_PER_SKILL = 13;
// 용어끼리 잇는 세로선이 지나게 고리의 맨 위와 맨 아래에 비우는 너비의 반
const RING_LINE_GAP = SKILL_RADIUS + 2;
const RING_TOP_ANGLE = -Math.PI / 2;
const RING_BOTTOM_ANGLE = Math.PI / 2;
const FIRST_SKILL_SHIFT = 0.25;

export interface OntologyLayout {
  // 용어와 스킬 점의 자리
  points: Map<string, Point>;
  // 용어 이름을 적을 높이
  labelY: Map<string, number>;
  width: number;
  height: number;
}

interface TermRing {
  id: string;
  parentIds: string[];
  skillIds: string[];
  radius: number;
}

interface TermPlaces {
  points: Map<string, Point>;
  width: number;
  height: number;
}

// ponytail: 층 안 순서를 한 번만 정렬해 용어가 수십 개를 넘으면 선이 많이 엇갈릴 수 있다
export function layoutOntology(graph: OntologyGraphData): OntologyLayout {
  const rings = makeTermRings(graph);
  const { points, width, height } = placeTerms(groupByDepth(rings));
  const labelY = new Map<string, number>();
  for (const ring of rings) {
    const center = points.get(ring.id);
    if (center === undefined) {
      continue;
    }
    labelY.set(ring.id, getLabelY(ring, center));
    ring.skillIds.forEach((skillId, index) => {
      const angle = getSkillAngle(ring, index);
      points.set(skillId, {
        x: center.x + ring.radius * Math.cos(angle),
        y: center.y + ring.radius * Math.sin(angle),
      });
    });
  }
  return { points, labelY, width, height };
}

function makeTermRings(graph: OntologyGraphData): TermRing[] {
  // 스킬이 용어 여럿에 맞아도 점은 하나라서, 처음 적힌 용어의 고리에만 둔다
  const termIdBySkillId = new Map<string, string>();
  for (const edge of graph.edges) {
    if (edge.kind !== EdgeKind.IS_A && !termIdBySkillId.has(edge.source)) {
      termIdBySkillId.set(edge.source, edge.target);
    }
  }
  const placedSkillIds = [...termIdBySkillId.keys()];
  const parentEdges = graph.edges.filter((edge) => edge.kind === EdgeKind.IS_A);
  const terms = graph.nodes.filter((node) => node.kind === NodeKind.TERM);
  return terms.map(({ id }) => {
    const myParentEdges = parentEdges.filter((edge) => edge.source === id);
    const skillIds = placedSkillIds.filter((skillId) => termIdBySkillId.get(skillId) === id);
    return {
      id,
      parentIds: myParentEdges.map((edge) => edge.target),
      skillIds,
      radius: getRingRadius(skillIds.length),
    };
  });
}

function getRingRadius(skillCount: number): number {
  if (skillCount === 0) {
    return EMPTY_RING_RADIUS;
  }
  const circumference = skillCount * RING_SPACE_PER_SKILL;
  return Math.max(SMALLEST_RING_RADIUS, circumference / (2 * Math.PI));
}

// 상위 용어가 없는 용어를 0 층에, 나머지는 가장 아래에 있는 상위 용어의 바로 아래층에 둔다
function groupByDepth(rings: TermRing[]): TermRing[][] {
  const ringById = new Map(rings.map((ring) => [ring.id, ring]));
  const depthById = new Map<string, number>();

  function getDepth(id: string): number {
    const known = depthById.get(id);
    if (known !== undefined) {
      return known;
    }
    // 남이 올린 용어집은 상위 용어가 돌고 돌 수 있어, 지나는 중인 용어를 0 층으로 보고 멈춘다
    depthById.set(id, 0);
    let depth = 0;
    for (const parentId of ringById.get(id)?.parentIds ?? []) {
      depth = Math.max(depth, getDepth(parentId) + 1);
    }
    depthById.set(id, depth);
    return depth;
  }

  const rows: TermRing[][] = [];
  for (const ring of rings) {
    const depth = getDepth(ring.id);
    const row = rows[depth] ?? [];
    rows[depth] = [...row, ring];
  }
  // 상위 용어가 돌면 비는 층이 생길 수 있다
  return rows.filter((row) => row !== undefined);
}

// 위층부터 한 층씩 놓는다. 층 안에서는 상위 용어 바로 아래에 두되, 옆 용어와 겹치면 오른쪽으로 민다
function placeTerms(rows: TermRing[][]): TermPlaces {
  const points = new Map<string, Point>();
  let width = 2 * PADDING;
  let y = PADDING;
  for (const row of rows) {
    const rowRadius = Math.max(...row.map((ring) => ring.radius));
    y += rowRadius;
    const places = row.map((ring) => ({ ring, wantedX: getParentCenterX(ring, points) }));
    places.sort((left, right) => left.wantedX - right.wantedX);
    let leftEdge = PADDING;
    for (const { ring, wantedX } of places) {
      const x = Math.max(leftEdge + ring.radius, wantedX);
      points.set(ring.id, { x, y });
      leftEdge = x + ring.radius + COLUMN_GAP;
    }
    width = Math.max(width, leftEdge - COLUMN_GAP + PADDING);
    y += rowRadius + ROW_GAP;
  }
  return { points, width, height: y - ROW_GAP + PADDING };
}

// 상위 용어들의 한가운데. 상위 용어가 없으면 0 이다
function getParentCenterX(ring: TermRing, points: Map<string, Point>): number {
  let sum = 0;
  let count = 0;
  for (const parentId of ring.parentIds) {
    const parent = points.get(parentId);
    if (parent !== undefined) {
      sum += parent.x;
      count += 1;
    }
  }
  return count === 0 ? 0 : sum / count;
}

// 스킬의 앞 반은 고리의 오른쪽에 위에서 아래로, 뒤 반은 왼쪽에 아래에서 위로 놓는다
function getSkillAngle(ring: TermRing, index: number): number {
  const gap = Math.asin(RING_LINE_GAP / ring.radius);
  const halfRing = Math.PI - 2 * gap;
  const turn = (index + FIRST_SKILL_SHIFT) / ring.skillIds.length;
  if (turn < 0.5) {
    return RING_TOP_ANGLE + gap + 2 * turn * halfRing;
  }
  return RING_BOTTOM_ANGLE + gap + 2 * (turn - 0.5) * halfRing;
}

function getLabelY(ring: TermRing, center: Point): number {
  const outerRadius = ring.skillIds.length === 0 ? TERM_RADIUS : ring.radius + SKILL_RADIUS;
  return center.y + outerRadius + LABEL_GAP;
}
