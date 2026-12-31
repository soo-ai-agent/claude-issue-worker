import { EdgeKind, NodeKind } from "@/features/skills/utils/ontology-graph";
import type { OntologyGraphData, OntologyGraphEdge, OntologyGraphNode } from "@/features/skills/utils/ontology-graph";
import { SKILL_RADIUS, TERM_RADIUS } from "@/features/skills/utils/ontology-layout";
import type { OntologyLayout } from "@/features/skills/utils/ontology-layout";
import type { SkillNode, Term, Vocabulary } from "@/features/skills/types";
import type { Point } from "@/types/shared";

const ARROW_GAP = 1;

interface OntologyLine {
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
    const point = layout.points.get(node.id);
    if (point !== undefined) {
      const radius = node.kind === NodeKind.TERM ? TERM_RADIUS : SKILL_RADIUS;
      dots.push({ node, point, radius, labelY: layout.labelY.get(node.id) ?? point.y });
    }
  }

  const lines: OntologyLine[] = [];
  for (const edge of graph.edges) {
    const start = dots.find((dot) => dot.node.id === edge.source);
    const target = dots.find((dot) => dot.node.id === edge.target);
    if (start !== undefined && target !== undefined) {
      lines.push({ edge, start: start.point, end: getLineEnd(edge, start.point, target) });
    }
  }
  return { lines, dots, width: layout.width, height: layout.height };
}

function getLineEnd(edge: OntologyGraphEdge, start: Point, target: OntologyDot): Point {
  const end = target.point;
  if (edge.kind !== EdgeKind.IS_A) {
    return end;
  }
  const cutLength = target.radius + ARROW_GAP;
  const length = Math.hypot(end.x - start.x, end.y - start.y) || 1;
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

export function makeOntologyTermRows(vocabulary: Vocabulary, skills: SkillNode[], projectTermIds: Set<string>): OntologyTermRow[] {
  const labelById = new Map(vocabulary.terms.map((term) => [term.id, term.label]));
  return vocabulary.terms.map((term) => {
    const parentIds = [...new Set(term.parentIds)];
    return {
      term,
      parentLabels: parentIds.map((id) => labelById.get(id) ?? id),
      skills: skills.filter((skill) => skill.appliesTo.includes(term.id)),
      isInProject: projectTermIds.has(term.id),
    };
  });
}
