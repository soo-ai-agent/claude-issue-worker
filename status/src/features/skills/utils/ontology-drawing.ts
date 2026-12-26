import type { SkillNode } from "@/features/skills/types/skill-node";
import type { Term } from "@/features/skills/types/term";
import type { Vocabulary } from "@/features/skills/types/vocabulary";
import { EdgeKind, NodeKind, type OntologyGraphData, type OntologyGraphEdge, type OntologyGraphNode, type OntologyLayout, SKILL_RADIUS, TERM_RADIUS } from "@/features/skills/utils/ontology-graph";
import type { Point } from "@/types/point";

export interface OntologyLine {
  readonly edge: OntologyGraphEdge;
  readonly start: Point;
  readonly end: Point;
}

export interface OntologyDot {
  readonly node: OntologyGraphNode;
  readonly point: Point;
  readonly radius: number;
  readonly labelY: number;
}

export interface OntologyDrawing {
  readonly lines: readonly OntologyLine[];
  readonly dots: readonly OntologyDot[];
  readonly width: number;
  readonly height: number;
}

export interface OntologyTermRow {
  readonly term: Term;
  readonly parentLabels: readonly string[];
  readonly skills: readonly SkillNode[];
  readonly isInProject: boolean;
}

function getNodeRadius(node: OntologyGraphNode): number {
  return node.kind === NodeKind.TERM ? TERM_RADIUS : SKILL_RADIUS;
}

function cutLineEnd(from: Point, to: Point, by: number): Point {
  const length: number = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: to.x - ((to.x - from.x) / length) * by, y: to.y - ((to.y - from.y) / length) * by };
}

export function makeOntologyDrawing(graph: OntologyGraphData, layout: OntologyLayout): OntologyDrawing {
  const nodeById: ReadonlyMap<string, OntologyGraphNode> = new Map(graph.nodes.map((node: OntologyGraphNode): [string, OntologyGraphNode] => [node.id, node]));
  return {
    lines: graph.edges.flatMap((edge: OntologyGraphEdge): OntologyLine[] => {
      const start: Point | null = layout.points.get(edge.source) ?? null;
      const target: Point | null = layout.points.get(edge.target) ?? null;
      const targetNode: OntologyGraphNode | null = nodeById.get(edge.target) ?? null;
      if (start === null || target === null || targetNode === null) {
        return [];
      }
      return [{ edge: edge, start: start, end: edge.kind === EdgeKind.IS_A ? cutLineEnd(start, target, getNodeRadius(targetNode) + 1) : target }];
    }),
    dots: graph.nodes.flatMap((node: OntologyGraphNode): OntologyDot[] => {
      const point: Point | null = layout.points.get(node.id) ?? null;
      return point === null ? [] : [{ node: node, point: point, radius: getNodeRadius(node), labelY: layout.labelY.get(node.id) ?? point.y }];
    }),
    width: layout.width,
    height: layout.height,
  };
}

export function makeOntologyTermRows(vocabulary: Vocabulary, skills: readonly SkillNode[], projectTermIds: ReadonlySet<string>): OntologyTermRow[] {
  const labelById: ReadonlyMap<string, string> = new Map(vocabulary.terms.map((term: Term): [string, string] => [term.id, term.label]));
  return vocabulary.terms.map((term: Term): OntologyTermRow => ({
    term: term,
    parentLabels: [...new Set(term.isA)].map((id: string): string => labelById.get(id) ?? id),
    skills: skills.filter((skill: SkillNode): boolean => skill.appliesTo.includes(term.id)),
    isInProject: projectTermIds.has(term.id),
  }));
}
