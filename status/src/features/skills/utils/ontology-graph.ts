import type { GraphEdge } from "@/types/graph-edge";
import type { Point } from "@/types/point";
import type { RecommendedSkill } from "@/features/skills/types/recommended-skill";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { Term } from "@/features/skills/types/term";
import type { Vocabulary } from "@/features/skills/types/vocabulary";

const PADDING: number = 40;
const ROW_GAP: number = 70;
const COLUMN_GAP: number = 36;
export const TERM_RADIUS: number = 9;
export const SKILL_RADIUS: number = 4;
const EMPTY_RING_RADIUS: number = TERM_RADIUS + 16;
const SMALLEST_RING_RADIUS: number = 30;
const RING_SPACE_PER_SKILL: number = 13;
const RING_LINE_GAP: number = SKILL_RADIUS + 2;
const RING_TOP_ANGLE: number = -Math.PI / 2;
const RING_BOTTOM_ANGLE: number = Math.PI / 2;
const FIRST_SKILL_SHIFT: number = 0.25;
const LABEL_GAP: number = 14;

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
  readonly id: string;
  readonly kind: NodeKind;
  readonly label: string;
  readonly title: string;
  readonly isMatched: boolean;
  readonly skill: SkillNode | null;
}

export interface OntologyGraphEdge extends GraphEdge {
  readonly kind: EdgeKind;
  readonly isMatched: boolean;
}

export interface OntologyGraphData {
  readonly nodes: readonly OntologyGraphNode[];
  readonly edges: readonly OntologyGraphEdge[];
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
  ].filter((line: string): boolean => line !== "").join("\n");
}

function makeTermNode(term: Term, isMatched: boolean): OntologyGraphNode {
  return { id: makeTermNodeId(term.id), kind: NodeKind.TERM, label: term.label, title: makeTermTitle(term), isMatched: isMatched, skill: null };
}

function makeSkillNode(skill: SkillNode, isMatched: boolean): OntologyGraphNode {
  const key: string = makeSkillKey(skill);
  const title: string = skill.description === "" ? key : `${key}\n${skill.description}`;
  return { id: makeSkillNodeId(skill), kind: NodeKind.SKILL, label: key, title: title, isMatched: isMatched, skill: skill };
}

function pickKnownIds(ids: readonly string[], termIds: ReadonlySet<string>): string[] {
  return [...new Set(ids)].filter((id: string): boolean => termIds.has(id));
}

export function buildOntologyGraph(vocabulary: Vocabulary, skills: readonly SkillNode[], projectTermIds: ReadonlySet<string>, recommended: readonly RecommendedSkill[], termsOnly: boolean): OntologyGraphData {
  const termIds: Set<string> = new Set(vocabulary.terms.map((term: Term): string => term.id));
  const termNodes: OntologyGraphNode[] = vocabulary.terms.map((term: Term): OntologyGraphNode => makeTermNode(term, projectTermIds.has(term.id)));
  const termEdges: OntologyGraphEdge[] = vocabulary.terms.flatMap((term: Term): OntologyGraphEdge[] => (
    pickKnownIds(term.parentIds, termIds).map((parentId: string): OntologyGraphEdge => ({
      source: makeTermNodeId(term.id),
      target: makeTermNodeId(parentId),
      kind: EdgeKind.IS_A,
      isMatched: projectTermIds.has(term.id) && projectTermIds.has(parentId),
    }))
  ));
  if (termsOnly) {
    return { nodes: termNodes, edges: termEdges };
  }

  const recommendedKeys: Set<string> = new Set(recommended.map((item: RecommendedSkill): string => makeSkillKey(item.skill)));
  const isRecommended = (skill: SkillNode): boolean => recommendedKeys.has(makeSkillKey(skill));
  const skillNodes: OntologyGraphNode[] = skills.map((skill: SkillNode): OntologyGraphNode => makeSkillNode(skill, isRecommended(skill)));
  const skillEdges: OntologyGraphEdge[] = skills.flatMap((skill: SkillNode): OntologyGraphEdge[] => (
    pickKnownIds(skill.appliesTo, termIds).map((termId: string): OntologyGraphEdge => ({
      source: makeSkillNodeId(skill),
      target: makeTermNodeId(termId),
      kind: skill.hasAppliesTo ? EdgeKind.APPLIES_TO : EdgeKind.GROUP,
      isMatched: isRecommended(skill) && projectTermIds.has(termId),
    }))
  ));
  return { nodes: [...termNodes, ...skillNodes], edges: [...termEdges, ...skillEdges] };
}

export interface OntologyLayout {
  readonly points: Map<string, Point>;
  readonly labelY: Map<string, number>;
  readonly width: number;
  readonly height: number;
}

interface TermRing {
  readonly id: string;
  readonly parentIds: readonly string[];
  readonly skillIds: readonly string[];
  readonly radius: number;
}

function getRingRadius(skillCount: number): number {
  return skillCount === 0 ? EMPTY_RING_RADIUS : Math.max(SMALLEST_RING_RADIUS, (skillCount * RING_SPACE_PER_SKILL) / (2 * Math.PI));
}

function makeTermRings(graph: OntologyGraphData): TermRing[] {
  const parentEdges: OntologyGraphEdge[] = graph.edges.filter((edge: OntologyGraphEdge): boolean => edge.kind === EdgeKind.IS_A);
  const firstTermBySkill: Map<string, string> = new Map();
  for (const edge of graph.edges) {
    if (edge.kind !== EdgeKind.IS_A && !firstTermBySkill.has(edge.source)) {
      firstTermBySkill.set(edge.source, edge.target);
    }
  }
  const terms: OntologyGraphNode[] = graph.nodes.filter((node: OntologyGraphNode): boolean => node.kind === NodeKind.TERM);
  return terms.map((term: OntologyGraphNode): TermRing => {
    const skillIds: string[] = [...firstTermBySkill.keys()].filter((skillId: string): boolean => firstTermBySkill.get(skillId) === term.id);
    return {
      id: term.id,
      parentIds: parentEdges.filter((edge: OntologyGraphEdge): boolean => edge.source === term.id).map((edge: OntologyGraphEdge): string => edge.target),
      skillIds: skillIds,
      radius: getRingRadius(skillIds.length),
    };
  });
}

function groupByDepth(rings: readonly TermRing[]): TermRing[][] {
  const ringById: Map<string, TermRing> = new Map(rings.map((ring: TermRing): [string, TermRing] => [ring.id, ring]));
  const depthById: Map<string, number> = new Map();
  function getDepth(id: string): number {
    const known: number | undefined = depthById.get(id);
    if (known !== undefined) {
      return known;
    }
    // 남이 올린 용어집은 상위 용어가 돌고 돌 수 있어, 지나는 중인 용어를 0 층으로 보고 멈춘다
    depthById.set(id, 0);
    const parentIds: readonly string[] = ringById.get(id)?.parentIds ?? [];
    const depth: number = Math.max(-1, ...parentIds.map(getDepth)) + 1;
    depthById.set(id, depth);
    return depth;
  }

  const rows: TermRing[][] = [];
  for (const ring of rings) {
    const depth: number = getDepth(ring.id);
    rows[depth] = [...(rows[depth] ?? []), ring];
  }
  return rows.filter((row: TermRing[] | undefined): boolean => row !== undefined);
}

function getParentCenterX(parentIds: readonly string[], points: ReadonlyMap<string, Point>): number {
  const parentXs: number[] = parentIds.flatMap((parentId: string): number | [] => points.get(parentId)?.x ?? []);
  if (parentXs.length === 0) {
    return 0;
  }
  return parentXs.reduce((sum: number, parentX: number): number => sum + parentX, 0) / parentXs.length;
}

interface WantedPlace {
  readonly ring: TermRing;
  readonly wantedX: number;
}

function placeTerms(rows: readonly TermRing[][]): { points: Map<string, Point>; width: number; height: number } {
  const points: Map<string, Point> = new Map();
  let width: number = 2 * PADDING;
  let y: number = PADDING;
  for (const row of rows) {
    const rowRadius: number = Math.max(...row.map((ring: TermRing): number => ring.radius));
    y += rowRadius;
    const places: WantedPlace[] = row
      .map((ring: TermRing): WantedPlace => ({ ring: ring, wantedX: getParentCenterX(ring.parentIds, points) }))
      .sort((one: WantedPlace, other: WantedPlace): number => one.wantedX - other.wantedX);
    let left: number = PADDING;
    for (const { ring, wantedX } of places) {
      const x: number = Math.max(left + ring.radius, wantedX);
      points.set(ring.id, { x: x, y: y });
      left = x + ring.radius + COLUMN_GAP;
    }
    width = Math.max(width, left - COLUMN_GAP + PADDING);
    y += rowRadius + ROW_GAP;
  }
  return { points: points, width: width, height: y - ROW_GAP + PADDING };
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

// ponytail: 층 안 순서를 한 번만 정렬해 용어가 수십 개를 넘으면 선이 많이 엇갈릴 수 있다
export function layoutOntology(graph: OntologyGraphData): OntologyLayout {
  const rings: TermRing[] = makeTermRings(graph);
  const { points, width, height } = placeTerms(groupByDepth(rings));
  const labelY: Map<string, number> = new Map();
  for (const ring of rings) {
    const center: Point | undefined = points.get(ring.id);
    if (center === undefined) {
      continue;
    }
    labelY.set(ring.id, getLabelY(ring, center));
    ring.skillIds.forEach((skillId: string, index: number): void => {
      const angle: number = getSkillAngle(ring, index);
      points.set(skillId, { x: center.x + ring.radius * Math.cos(angle), y: center.y + ring.radius * Math.sin(angle) });
    });
  }
  return { points: points, labelY: labelY, width: width, height: height };
}
