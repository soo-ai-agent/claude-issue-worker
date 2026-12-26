import type { SkillNode } from "@/features/skills/types/skill-node";
import type { Term } from "@/features/skills/types/term";
import type { Vocabulary } from "@/features/skills/types/vocabulary";
import { EdgeKind, NodeKind, type OntologyGraphData, type OntologyGraphEdge, type OntologyGraphNode, type OntologyLayout, SKILL_RADIUS, TERM_RADIUS } from "@/features/skills/utils/ontology-graph";
import type { Point } from "@/types/point";

/** 그래프에 그을 선 하나입니다. */
export interface OntologyLine {
  readonly edge: OntologyGraphEdge;
  readonly start: Point;
  readonly end: Point;
}

/** 그래프에 찍을 점 하나입니다. */
export interface OntologyDot {
  readonly node: OntologyGraphNode;
  readonly point: Point;
  readonly radius: number;
  // 용어 이름을 적을 높이(글자 밑줄)
  readonly labelY: number;
}

/** 배치가 끝난 그래프를 그릴 때 쓰는 선, 점, 그림 크기입니다. */
export interface OntologyDrawing {
  readonly lines: readonly OntologyLine[];
  readonly dots: readonly OntologyDot[];
  readonly width: number;
  readonly height: number;
}

/** 표에서 용어 하나를 보여 주는 줄입니다. */
export interface OntologyTermRow {
  readonly term: Term;
  // 상위 용어의 이름
  readonly parentLabels: readonly string[];
  // 이 용어를 적은 스킬
  readonly skills: readonly SkillNode[];
  readonly isInProject: boolean;
}

function radiusOf(node: OntologyGraphNode): number {
  return node.kind === NodeKind.TERM ? TERM_RADIUS : SKILL_RADIUS;
}

// 화살표 끝이 점 테두리에 닿게 선 끝을 반지름만큼 당긴다
function shorten(from: Point, to: Point, by: number): Point {
  const length: number = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: to.x - ((to.x - from.x) / length) * by, y: to.y - ((to.y - from.y) / length) * by };
}

/** 배치한 자리로 선과 점을 만듭니다. 자리를 정하지 못한 점과 그 점에 닿는 선은 뺍니다. */
export function ontologyDrawingOf(graph: OntologyGraphData, layout: OntologyLayout): OntologyDrawing {
  const nodeById: ReadonlyMap<string, OntologyGraphNode> = new Map(graph.nodes.map((node: OntologyGraphNode): [string, OntologyGraphNode] => [node.id, node]));
  return {
    lines: graph.edges.flatMap((edge: OntologyGraphEdge): OntologyLine[] => {
      const start: Point | null = layout.points.get(edge.source) ?? null;
      const target: Point | null = layout.points.get(edge.target) ?? null;
      const targetNode: OntologyGraphNode | null = nodeById.get(edge.target) ?? null;
      if (start === null || target === null || targetNode === null) {
        return [];
      }
      return [{ edge: edge, start: start, end: edge.kind === EdgeKind.IS_A ? shorten(start, target, radiusOf(targetNode) + 1) : target }];
    }),
    dots: graph.nodes.flatMap((node: OntologyGraphNode): OntologyDot[] => {
      const point: Point | null = layout.points.get(node.id) ?? null;
      return point === null ? [] : [{ node: node, point: point, radius: radiusOf(node), labelY: layout.labelY.get(node.id) ?? point.y }];
    }),
    width: layout.width,
    height: layout.height,
  };
}

/** 용어집의 용어마다 상위 용어와 붙은 스킬을 모읍니다. 그래프의 점은 마우스로만 누를 수 있어, 표가 같은 스킬을 링크로 보여 줍니다. */
export function ontologyTermRowsOf(vocabulary: Vocabulary, skills: readonly SkillNode[], projectTermIds: ReadonlySet<string>): OntologyTermRow[] {
  const labelOf: ReadonlyMap<string, string> = new Map(vocabulary.terms.map((term: Term): [string, string] => [term.id, term.label]));
  return vocabulary.terms.map((term: Term): OntologyTermRow => ({
    term: term,
    parentLabels: [...new Set(term.isA)].map((id: string): string => labelOf.get(id) ?? id),
    skills: skills.filter((skill: SkillNode): boolean => skill.appliesTo.includes(term.id)),
    isInProject: projectTermIds.has(term.id),
  }));
}
