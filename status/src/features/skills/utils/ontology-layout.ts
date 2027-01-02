import { EdgeKind, NodeKind, type OntologyGraphData, type OntologyGraphEdge, type OntologyGraphNode } from "@/features/skills/utils/ontology-graph";
import type { Point } from "@/types/shared";

export const TERM_RADIUS: number = 9;
export const SKILL_RADIUS: number = 4;

const PADDING: number = 40;
const ROW_GAP: number = 70;
const COLUMN_GAP: number = 36;
const LABEL_GAP: number = 14;

const EMPTY_RING_RADIUS: number = TERM_RADIUS + 16;
const SMALLEST_RING_RADIUS: number = 30;
const RING_SPACE_PER_SKILL: number = 13;
const RING_LINE_GAP: number = SKILL_RADIUS + 2;
const RING_TOP_ANGLE: number = -Math.PI / 2;
const RING_BOTTOM_ANGLE: number = Math.PI / 2;
const FIRST_SKILL_SHIFT: number = 0.25;

export interface OntologyLayout {
  points: Map<string, Point>;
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

interface WantedPlace {
  ring: TermRing;
  wantedX: number;
}

interface TermPlaces {
  points: Map<string, Point>;
  width: number;
  height: number;
}

// ponytail: 층 안 순서를 한 번만 정렬해 용어가 수십 개를 넘으면 선이 많이 엇갈릴 수 있다
export function makeOntologyLayout(graph: OntologyGraphData): OntologyLayout {
  const rings: TermRing[] = makeTermRings(graph);
  const { points, width, height }: TermPlaces = placeTerms(groupByDepth(rings));
  const labelY: Map<string, number> = new Map<string, number>();
  for (const ring of rings) {
    const center: Point | undefined = points.get(ring.id);
    if (center === undefined) {
      continue;
    }
    labelY.set(ring.id, getLabelY(ring, center));
    ring.skillIds.forEach((skillId: string, index: number): void => {
      const angle: number = getSkillAngle(ring, index);
      points.set(skillId, {
        x: center.x + ring.radius * Math.cos(angle),
        y: center.y + ring.radius * Math.sin(angle),
      });
    });
  }
  return { points, labelY, width, height };
}

function makeTermRings(graph: OntologyGraphData): TermRing[] {
  const termIdBySkillId: Map<string, string> = new Map<string, string>();
  for (const edge of graph.edges) {
    if (edge.kind !== EdgeKind.IS_A && !termIdBySkillId.has(edge.source)) {
      termIdBySkillId.set(edge.source, edge.target);
    }
  }
  const placedSkillIds: string[] = [...termIdBySkillId.keys()];
  const parentEdges: OntologyGraphEdge[] = graph.edges.filter((edge: OntologyGraphEdge): boolean => edge.kind === EdgeKind.IS_A);
  const terms: OntologyGraphNode[] = graph.nodes.filter((node: OntologyGraphNode): boolean => node.kind === NodeKind.TERM);
  return terms.map(({ id }: OntologyGraphNode): TermRing => {
    const myParentEdges: OntologyGraphEdge[] = parentEdges.filter((edge: OntologyGraphEdge): boolean => edge.source === id);
    const skillIds: string[] = placedSkillIds.filter((skillId: string): boolean => termIdBySkillId.get(skillId) === id);
    return {
      id,
      parentIds: myParentEdges.map((edge: OntologyGraphEdge): string => edge.target),
      skillIds,
      radius: getRingRadius(skillIds.length),
    };
  });
}

function getRingRadius(skillCount: number): number {
  if (skillCount === 0) {
    return EMPTY_RING_RADIUS;
  }
  const circumference: number = skillCount * RING_SPACE_PER_SKILL;
  return Math.max(SMALLEST_RING_RADIUS, circumference / (2 * Math.PI));
}

function groupByDepth(rings: readonly TermRing[]): TermRing[][] {
  const ringById: Map<string, TermRing> = new Map(rings.map((ring: TermRing): [string, TermRing] => [ring.id, ring]));
  const depthById: Map<string, number> = new Map<string, number>();

  function getDepth(id: string): number {
    const known: number | undefined = depthById.get(id);
    if (known !== undefined) {
      return known;
    }
    // 남이 올린 용어집은 상위 용어가 돌고 돌 수 있어, 지나는 중인 용어를 0 층으로 보고 멈춘다
    depthById.set(id, 0);
    let depth: number = 0;
    for (const parentId of ringById.get(id)?.parentIds ?? []) {
      depth = Math.max(depth, getDepth(parentId) + 1);
    }
    depthById.set(id, depth);
    return depth;
  }

  const depths: number[] = rings.map((ring: TermRing): number => getDepth(ring.id));
  const uniqueDepths: number[] = [...new Set(depths)].sort((left: number, right: number): number => left - right);
  return uniqueDepths.map((depth: number): TermRing[] => rings.filter((_: TermRing, index: number): boolean => depths[index] === depth));
}

function placeTerms(rows: readonly TermRing[][]): TermPlaces {
  const points: Map<string, Point> = new Map<string, Point>();
  let width: number = 2 * PADDING;
  let y: number = PADDING;
  for (const row of rows) {
    const rowRadius: number = Math.max(...row.map((ring: TermRing): number => ring.radius));
    y += rowRadius;
    const places: WantedPlace[] = row.map((ring: TermRing): WantedPlace => ({ ring, wantedX: getParentCenterX(ring, points) }));
    places.sort((left: WantedPlace, right: WantedPlace): number => left.wantedX - right.wantedX);
    let leftEdge: number = PADDING;
    for (const { ring, wantedX } of places) {
      const x: number = Math.max(leftEdge + ring.radius, wantedX);
      points.set(ring.id, { x, y });
      leftEdge = x + ring.radius + COLUMN_GAP;
    }
    width = Math.max(width, leftEdge - COLUMN_GAP + PADDING);
    y += rowRadius + ROW_GAP;
  }
  return { points, width, height: y - ROW_GAP + PADDING };
}

function getParentCenterX(ring: TermRing, points: Map<string, Point>): number {
  let sum: number = 0;
  let count: number = 0;
  for (const parentId of ring.parentIds) {
    const parent: Point | undefined = points.get(parentId);
    if (parent !== undefined) {
      sum += parent.x;
      count += 1;
    }
  }
  return count === 0 ? 0 : sum / count;
}

function getSkillAngle(ring: TermRing, index: number): number {
  const gap: number = Math.asin(RING_LINE_GAP / ring.radius);
  const halfRing: number = Math.PI - 2 * gap;
  const turn: number = (index + FIRST_SKILL_SHIFT) / ring.skillIds.length;
  if (turn < 0.5) {
    return RING_TOP_ANGLE + gap + 2 * turn * halfRing;
  }
  return RING_BOTTOM_ANGLE + gap + 2 * (turn - 0.5) * halfRing;
}

function getLabelY(ring: TermRing, center: Point): number {
  const outerRadius: number = ring.skillIds.length === 0 ? TERM_RADIUS : ring.radius + SKILL_RADIUS;
  return center.y + outerRadius + LABEL_GAP;
}
