// 그래프와 점의 자리를 합쳐 그림에 그릴 선과 점으로 바꾸고, 같은 내용을 표의 줄로도 만든다
import {
  EdgeKind,
  NodeKind,
  type OntologyGraphData,
  type OntologyGraphEdge,
  type OntologyGraphNode,
} from "@/features/skills/utils/ontology-graph";
import {
  type OntologyLayout,
  SKILL_RADIUS,
  TERM_RADIUS,
} from "@/features/skills/utils/ontology-layout";
import type { SkillNode, Term, Vocabulary } from "@/features/skills/types";
import type { Point } from "@/types/shared";

// 화살표 끝과 용어 점 사이의 틈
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

export function makeOntologyDrawing(
  graph: OntologyGraphData,
  layout: OntologyLayout,
): OntologyDrawing {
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

// 상위 용어로 가는 선은 끝에 화살표가 있어서, 점에 가리지 않게 점의 테두리에서 멈춘다
function getLineEnd(edge: OntologyGraphEdge, start: Point, target: OntologyDot): Point {
  const end = target.point;
  if (edge.kind !== EdgeKind.IS_A) {
    return end;
  }
  const cutLength = target.radius + ARROW_GAP;
  // 두 점이 겹치면 길이가 0 이라 나눌 수 없으므로 1 로 본다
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

export function makeOntologyTermRows(
  vocabulary: Vocabulary,
  skills: SkillNode[],
  projectTermIds: Set<string>,
): OntologyTermRow[] {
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
