import { EdgeKind, NodeKind, type OntologyGraphData, type OntologyGraphEdge, type OntologyGraphNode } from "@/features/skills/utils/ontology-graph";
import { type OntologyLayout, SKILL_RADIUS, TERM_RADIUS } from "@/features/skills/utils/ontology-layout";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { Term } from "@/features/skills/types/term";
import type { Vocabulary } from "@/features/skills/types/vocabulary";
import type { Point } from "@/types/point";

const ARROW_GAP: number = 1;

export interface OntologyLine {
  edge: OntologyGraphEdge;
  start: Point;
  end: Point;
}

export interface OntologyDot {
  node: OntologyGraphNode;
  point: Point;
  radius: number;
  labelY: number;
}

export interface OntologyDrawing {
  lines: OntologyLine[];
  dots: OntologyDot[];
  width: number;
  height: number;
}

export function makeOntologyDrawing(graph: OntologyGraphData, layout: OntologyLayout): OntologyDrawing {
  const dots: OntologyDot[] = [];
  for (const node of graph.nodes) {
    const point: Point | undefined = layout.points.get(node.id);
    if (point !== undefined) {
      const radius: number = node.kind === NodeKind.TERM ? TERM_RADIUS : SKILL_RADIUS;
      dots.push({ node, point, radius, labelY: layout.labelY.get(node.id) ?? point.y });
    }
  }

  const lines: OntologyLine[] = [];
  for (const edge of graph.edges) {
    const start: OntologyDot | undefined = dots.find((dot: OntologyDot): boolean => dot.node.id === edge.source);
    const target: OntologyDot | undefined = dots.find((dot: OntologyDot): boolean => dot.node.id === edge.target);
    if (start !== undefined && target !== undefined) {
      lines.push({ edge, start: start.point, end: getLineEnd(edge, start.point, target) });
    }
  }
  return { lines, dots, width: layout.width, height: layout.height };
}

function getLineEnd(edge: OntologyGraphEdge, start: Point, target: OntologyDot): Point {
  const end: Point = target.point;
  if (edge.kind !== EdgeKind.IS_A) {
    return end;
  }
  const cutLength: number = target.radius + ARROW_GAP;
  const length: number = Math.hypot(end.x - start.x, end.y - start.y) || 1;
  return {
    x: end.x - ((end.x - start.x) / length) * cutLength,
    y: end.y - ((end.y - start.y) / length) * cutLength,
  };
}

export interface OntologyTermRow {
  term: Term;
  parentLabels: string[];
  skills: SkillNode[];
  isInProject: boolean;
}

export function makeOntologyTermRows(vocabulary: Vocabulary, skills: readonly SkillNode[], projectTermIds: Set<string>): OntologyTermRow[] {
  const labelById: Map<string, string> = new Map(vocabulary.terms.map((term: Term): [string, string] => [term.id, term.label]));
  return vocabulary.terms.map((term: Term) => {
    const parentIds: string[] = [...new Set(term.parentIds)];
    return {
      term,
      parentLabels: parentIds.map((id: string): string => labelById.get(id) ?? id),
      skills: skills.filter((skill: SkillNode): boolean => skill.appliesTo.includes(term.id)),
      isInProject: projectTermIds.has(term.id),
    };
  });
}
