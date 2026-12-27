import type { GraphEdge } from "@/types/graph-edge";
import type { Point } from "@/types/point";
import type { RecommendedSkill } from "@/features/skills/types/recommended-skill";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { Term } from "@/features/skills/types/term";
import type { Vocabulary } from "@/features/skills/types/vocabulary";

const PADDING = 40;
const ROW_GAP = 70;
const COLUMN_GAP = 36;
export const TERM_RADIUS = 9;
export const SKILL_RADIUS = 4;
const EMPTY_RING_RADIUS = TERM_RADIUS + 16;
const SMALLEST_RING_RADIUS = 30;
const RING_SPACE_PER_SKILL = 13;
const RING_LINE_GAP = SKILL_RADIUS + 2;
const RING_TOP_ANGLE = -Math.PI / 2;
const RING_BOTTOM_ANGLE = Math.PI / 2;
const FIRST_SKILL_SHIFT = 0.25;
const LABEL_GAP = 14;

export enum NodeKind {
  TERM = "term",
  SKILL = "skill",
}

export enum EdgeKind {
  IS_A = "is-a",
  APPLIES_TO = "applies-to",
  GROUP = "group",
}

export interface OntologyGraphNode {
  id: string;
  kind: NodeKind;
  label: string;
  title: string;
  isMatched: boolean;
  skill: SkillNode | null;
}

export interface OntologyGraphEdge extends GraphEdge {
  kind: EdgeKind;
  isMatched: boolean;
}

export interface OntologyGraphData {
  nodes: OntologyGraphNode[];
  edges: OntologyGraphEdge[];
}

function makeTermNodeId(id: string): string {
  return `term:${id}`;
}

function makeSkillKey(skill: SkillNode): string {
  return `${skill.group}/${skill.name}`;
}

function makeSkillNodeId(skill: SkillNode): string {
  return `skill:${makeSkillKey(skill)}`;
}

function makeTermTitle(term: Term): string {
  return [
    `${term.label} (${term.id})`,
    term.description,
    term.aliases.length === 0 ? "" : `다른 이름: ${term.aliases.join(", ")}`,
  ]
    .filter((line) => line !== "")
    .join("\n");
}

function makeTermNode(term: Term, isMatched: boolean): OntologyGraphNode {
  return {
    id: makeTermNodeId(term.id),
    kind: NodeKind.TERM,
    label: term.label,
    title: makeTermTitle(term),
    isMatched,
    skill: null,
  };
}

function makeSkillNode(skill: SkillNode, isMatched: boolean): OntologyGraphNode {
  const key = makeSkillKey(skill);
  const title = skill.description === "" ? key : `${key}\n${skill.description}`;
  return { id: makeSkillNodeId(skill), kind: NodeKind.SKILL, label: key, title, isMatched, skill };
}

function pickKnownIds(ids: string[], termIds: Set<string>): string[] {
  return [...new Set(ids)].filter((id) => termIds.has(id));
}

export function buildOntologyGraph(
  vocabulary: Vocabulary,
  skills: SkillNode[],
  projectTermIds: Set<string>,
  recommended: RecommendedSkill[],
  termsOnly: boolean,
): OntologyGraphData {
  const termIds = new Set(vocabulary.terms.map((term) => term.id));
  const termNodes = vocabulary.terms.map((term) => makeTermNode(term, projectTermIds.has(term.id)));
  const termEdges = vocabulary.terms.flatMap((term) =>
    pickKnownIds(term.parentIds, termIds).map((parentId): OntologyGraphEdge => ({
      source: makeTermNodeId(term.id),
      target: makeTermNodeId(parentId),
      kind: EdgeKind.IS_A,
      isMatched: projectTermIds.has(term.id) && projectTermIds.has(parentId),
    })),
  );
  if (termsOnly) {
    return { nodes: termNodes, edges: termEdges };
  }

  const recommendedKeys = new Set(recommended.map((item) => makeSkillKey(item.skill)));
  const isRecommended = (skill: SkillNode): boolean => recommendedKeys.has(makeSkillKey(skill));
  const skillNodes = skills.map((skill) => makeSkillNode(skill, isRecommended(skill)));
  const skillEdges = skills.flatMap((skill) =>
    pickKnownIds(skill.appliesTo, termIds).map((termId): OntologyGraphEdge => ({
      source: makeSkillNodeId(skill),
      target: makeTermNodeId(termId),
      kind: skill.hasAppliesTo ? EdgeKind.APPLIES_TO : EdgeKind.GROUP,
      isMatched: isRecommended(skill) && projectTermIds.has(termId),
    })),
  );
  return { nodes: [...termNodes, ...skillNodes], edges: [...termEdges, ...skillEdges] };
}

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

function getRingRadius(skillCount: number): number {
  return skillCount === 0
    ? EMPTY_RING_RADIUS
    : Math.max(SMALLEST_RING_RADIUS, (skillCount * RING_SPACE_PER_SKILL) / (2 * Math.PI));
}

function makeTermRings(graph: OntologyGraphData): TermRing[] {
  const parentEdges = graph.edges.filter((edge) => edge.kind === EdgeKind.IS_A);
  const firstTermBySkill = new Map<string, string>();
  for (const edge of graph.edges) {
    if (edge.kind !== EdgeKind.IS_A && !firstTermBySkill.has(edge.source)) {
      firstTermBySkill.set(edge.source, edge.target);
    }
  }
  const terms = graph.nodes.filter((node) => node.kind === NodeKind.TERM);
  return terms.map((term): TermRing => {
    const skillIds = [...firstTermBySkill.keys()].filter(
      (skillId) => firstTermBySkill.get(skillId) === term.id,
    );
    return {
      id: term.id,
      parentIds: parentEdges.filter((edge) => edge.source === term.id).map((edge) => edge.target),
      skillIds,
      radius: getRingRadius(skillIds.length),
    };
  });
}

function groupByDepth(rings: TermRing[]): TermRing[][] {
  const ringById = new Map(rings.map((ring): [string, TermRing] => [ring.id, ring]));
  const depthById = new Map<string, number>();
  function getDepth(id: string): number {
    const known = depthById.get(id);
    if (known !== undefined) {
      return known;
    }
    // 남이 올린 용어집은 상위 용어가 돌고 돌 수 있어, 지나는 중인 용어를 0 층으로 보고 멈춘다
    depthById.set(id, 0);
    const parentIds: string[] = ringById.get(id)?.parentIds ?? [];
    const depth = Math.max(-1, ...parentIds.map(getDepth)) + 1;
    depthById.set(id, depth);
    return depth;
  }

  const rows: TermRing[][] = [];
  for (const ring of rings) {
    const depth = getDepth(ring.id);
    rows[depth] = [...(rows[depth] ?? []), ring];
  }
  return rows.filter((row) => row !== undefined);
}

function getParentCenterX(parentIds: string[], points: Map<string, Point>): number {
  const parentXs = parentIds.flatMap((parentId): number | [] => points.get(parentId)?.x ?? []);
  if (parentXs.length === 0) {
    return 0;
  }
  return parentXs.reduce((sum, parentX) => sum + parentX, 0) / parentXs.length;
}

interface WantedPlace {
  ring: TermRing;
  wantedX: number;
}

function placeTerms(rows: TermRing[][]): {
  points: Map<string, Point>;
  width: number;
  height: number;
} {
  const points = new Map<string, Point>();
  let width = 2 * PADDING;
  let y = PADDING;
  for (const row of rows) {
    const rowRadius = Math.max(...row.map((ring) => ring.radius));
    y += rowRadius;
    const places = row
      .map((ring): WantedPlace => ({ ring, wantedX: getParentCenterX(ring.parentIds, points) }))
      .sort((one, other) => one.wantedX - other.wantedX);
    let left = PADDING;
    for (const { ring, wantedX } of places) {
      const x = Math.max(left + ring.radius, wantedX);
      points.set(ring.id, { x, y });
      left = x + ring.radius + COLUMN_GAP;
    }
    width = Math.max(width, left - COLUMN_GAP + PADDING);
    y += rowRadius + ROW_GAP;
  }
  return { points, width, height: y - ROW_GAP + PADDING };
}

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
