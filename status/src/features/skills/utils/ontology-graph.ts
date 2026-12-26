import type { GraphEdge } from "@/types/graph-edge";
import type { Point } from "@/types/point";
import type { RecommendedSkill } from "@/features/skills/types/recommended-skill";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { Term } from "@/features/skills/types/term";
import type { Vocabulary } from "@/features/skills/types/vocabulary";

const PADDING: number = 40;
const ROW_GAP: number = 70;
const COLUMN_GAP: number = 36;
const RING_MIN: number = 30;
const RING_STEP: number = 13;
export const TERM_RADIUS: number = 9;
export const SKILL_RADIUS: number = 4;
const RING_CLEARANCE: number = SKILL_RADIUS + 2;
const LABEL_DROP: number = 14;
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

function termNodeId(id: string): string {
  return `term:${id}`;
}

function skillKey(skill: SkillNode): string {
  return `${skill.group}/${skill.name}`;
}

function termTitle(term: Term): string {
  return [
    `${term.label} (${term.id})`,
    term.description,
    term.aliases.length === 0 ? "" : `다른 이름: ${term.aliases.join(", ")}`,
  ].filter((line: string): boolean => line !== "").join("\n");
}

export function buildOntologyGraph(vocabulary: Vocabulary, skills: readonly SkillNode[], projectTermIds: ReadonlySet<string>, recommended: readonly RecommendedSkill[], termsOnly: boolean): OntologyGraphData {
  const termIds: Set<string> = new Set(vocabulary.terms.map((term: Term): string => term.id));
  const recommendedKeys: Set<string> = new Set(recommended.map((item: RecommendedSkill): string => skillKey(item.skill)));
  const nodes: OntologyGraphNode[] = vocabulary.terms.map((term: Term): OntologyGraphNode => ({
    id: termNodeId(term.id),
    kind: NodeKind.TERM,
    label: term.label,
    title: termTitle(term),
    isMatched: projectTermIds.has(term.id),
    skill: null,
  }));
  const edges: OntologyGraphEdge[] = vocabulary.terms.flatMap((term: Term): OntologyGraphEdge[] => [...new Set(term.isA)]
    .filter((parent: string): boolean => termIds.has(parent))
    .map((parent: string): OntologyGraphEdge => ({
      source: termNodeId(term.id),
      target: termNodeId(parent),
      kind: EdgeKind.IS_A,
      isMatched: projectTermIds.has(term.id) && projectTermIds.has(parent),
    })));
  if (termsOnly) {
    return { nodes: nodes, edges: edges };
  }
  for (const skill of skills) {
    const id: string = `skill:${skillKey(skill)}`;
    const isMatched: boolean = recommendedKeys.has(skillKey(skill));
    nodes.push({
      id: id,
      kind: NodeKind.SKILL,
      label: skillKey(skill),
      title: [skillKey(skill), skill.description].filter((line: string): boolean => line !== "").join("\n"),
      isMatched: isMatched,
      skill: skill,
    });
    for (const term of [...new Set(skill.appliesTo)].filter((termId: string): boolean => termIds.has(termId))) {
      edges.push({
        source: id,
        target: termNodeId(term),
        kind: skill.declared ? EdgeKind.APPLIES_TO : EdgeKind.GROUP,
        isMatched: isMatched && projectTermIds.has(term),
      });
    }
  }
  return { nodes: nodes, edges: edges };
}

export interface OntologyLayout {
  readonly points: Map<string, Point>;
  readonly labelY: Map<string, number>;
  readonly width: number;
  readonly height: number;
}

// ponytail: 층 안 순서를 한 번만 정렬해 용어가 수십 개를 넘으면 선이 많이 엇갈릴 수 있다
export function layoutOntology(graph: OntologyGraphData): OntologyLayout {
  const terms: OntologyGraphNode[] = graph.nodes.filter((node: OntologyGraphNode): boolean => node.kind === NodeKind.TERM);
  const parents: Map<string, string[]> = new Map(terms.map((node: OntologyGraphNode): [string, string[]] => [node.id, []]));
  const ringOf: Map<string, string[]> = new Map(terms.map((node: OntologyGraphNode): [string, string[]] => [node.id, []]));
  const placedSkills: Set<string> = new Set();
  for (const edge of graph.edges) {
    if (edge.kind === EdgeKind.IS_A) {
      parents.get(edge.source)?.push(edge.target);
    } else if (!placedSkills.has(edge.source)) {
      placedSkills.add(edge.source);
      ringOf.get(edge.target)?.push(edge.source);
    }
  }
  // 남이 올린 용어집은 상위 용어가 돌고 돌 수 있어, 지나는 중인 용어를 0 층으로 보고 멈춘다
  const depth: Map<string, number> = new Map();
  const visiting: Set<string> = new Set();
  function depthOf(id: string): number {
    const known: number | undefined = depth.get(id);
    if (known !== undefined) {
      return known;
    }
    if (visiting.has(id)) {
      return 0;
    }
    visiting.add(id);
    const value: number = Math.max(-1, ...(parents.get(id) ?? []).map(depthOf)) + 1;
    visiting.delete(id);
    depth.set(id, value);
    return value;
  }
  const ringRadius = (id: string): number => {
    const count: number = ringOf.get(id)?.length ?? 0;
    return count === 0 ? TERM_RADIUS + 16 : Math.max(RING_MIN, (count * RING_STEP) / (2 * Math.PI));
  };
  const rows: string[][] = [];
  for (const node of terms) {
    const row: number = depthOf(node.id);
    (rows[row] ??= []).push(node.id);
  }
  const points: Map<string, Point> = new Map();
  let y: number = PADDING;
  let width: number = 0;
  for (const row of rows.filter((ids: string[] | undefined): ids is string[] => ids !== undefined)) {
    const tallest: number = Math.max(...row.map(ringRadius));
    y += tallest;
    const wanted: Map<string, number> = new Map();
    for (const id of row) {
      const xs: number[] = (parents.get(id) ?? []).flatMap((parent: string): number | [] => points.get(parent)?.x ?? []);
      if (xs.length > 0) {
        wanted.set(id, xs.reduce((a: number, b: number): number => a + b, 0) / xs.length);
      }
    }
    const ordered: string[] = row.toSorted((a: string, b: string): number => (wanted.get(a) ?? 0) - (wanted.get(b) ?? 0));
    let x: number = PADDING;
    for (const id of ordered) {
      const radius: number = ringRadius(id);
      const at: number = Math.max(x + radius, wanted.get(id) ?? 0);
      points.set(id, { x: at, y: y });
      x = at + radius + COLUMN_GAP;
    }
    width = Math.max(width, x - COLUMN_GAP + PADDING);
    y += tallest + ROW_GAP;
  }
  const labelY: Map<string, number> = new Map();
  for (const [termId, ring] of ringOf) {
    const center: Point | undefined = points.get(termId);
    if (center === undefined) {
      continue;
    }
    const radius: number = ringRadius(termId);
    labelY.set(termId, center.y + (ring.length === 0 ? TERM_RADIUS : radius + SKILL_RADIUS) + LABEL_DROP);
    const gap: number = Math.asin(RING_CLEARANCE / radius);
    const arc: number = Math.PI - 2 * gap;
    ring.forEach((skillId: string, index: number): void => {
      const turn: number = (index + 0.25) / ring.length;
      const angle: number = turn < 0.5 ? -Math.PI / 2 + gap + 2 * turn * arc : Math.PI / 2 + gap + 2 * (turn - 0.5) * arc;
      points.set(skillId, { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) });
    });
  }
  return { points: points, labelY: labelY, width: Math.max(width, 2 * PADDING), height: y - ROW_GAP + PADDING };
}
