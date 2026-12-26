import type { GraphEdge } from "@/types/graph-edge";
import type { Point } from "@/types/point";
import type { RecommendedSkill } from "@/features/skills/types/recommended-skill";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { Term } from "@/features/skills/types/term";
import type { Vocabulary } from "@/features/skills/types/vocabulary";

const PADDING: number = 40;
// 층 사이 세로 간격과, 같은 층 이웃 용어 사이에 더 띄울 간격
const ROW_GAP: number = 70;
const COLUMN_GAP: number = 36;
// 스킬을 용어 둘레에 두르는 고리. 스킬이 많을수록 넓힌다
const RING_MIN: number = 30;
const RING_STEP: number = 13;
export const TERM_RADIUS: number = 9;
export const SKILL_RADIUS: number = 4;
// 용어끼리 잇는 세로선에서 스킬 점 중심까지 두는 최소 거리. 점 반지름보다 커야 점이 선에 얹히지 않는다
const RING_CLEARANCE: number = SKILL_RADIUS + 2;
// 이름 글자의 높이쯤. 이름을 점이나 고리 아래에 이만큼 띄워 적는다
const LABEL_DROP: number = 14;
export enum NodeKind {
  TERM = "term",
  SKILL = "skill",
}

export enum EdgeKind {
  // 용어 → 상위 용어
  IS_A = "is-a",
  // 스킬 → 용어. 스킬이 applies-to 에 직접 적음
  APPLIES_TO = "applies-to",
  // 스킬 → 용어. applies-to 가 없어 그룹 이름으로 대신함
  GROUP = "group",
}

export interface OntologyGraphNode {
  readonly id: string;
  readonly kind: NodeKind;
  readonly label: string;
  // 마우스를 올리면 보이는 이름, 설명, 다른 이름
  readonly title: string;
  // 이 저장소의 용어이거나 추천 스킬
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

/**
 * 용어집과 스킬로 그래프의 노드와 선을 만듭니다. 용어집에 없는 용어를 가리키는 선은 버려요(문제 구획이 따로 알려요).
 *
 * @param vocabulary - 용어집.
 * @param skills - 스킬 저장소의 스킬.
 * @param projectTermIds - 이 저장소의 용어(맞은 용어, always, 그 상위).
 * @param recommended - 추천 스킬.
 * @param termsOnly - 스킬 노드를 빼고 용어만 그릴지.
 */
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
  // 남이 올린 YAML 에 같은 값이 두 번 있어도 선은 하나만 긋는다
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
  // 용어 이름을 적을 높이(글자 밑줄). 스킬 고리가 있으면 고리 바깥 아래라서, 이름이 스킬 점과 선에 겹치지 않는다
  readonly labelY: Map<string, number>;
  readonly width: number;
  readonly height: number;
}

/**
 * 층 배치입니다. 상위가 없는 용어를 맨 위 층에, 하위 용어를 아래 층에 두고, 스킬은 첫 용어의 둘레에 고리로 두릅니다.
 * 같은 층에서는 상위 용어들의 가운데로 끌어 선이 덜 엇갈리게 합니다.
 * ponytail: 층 안 순서는 한 번의 무게중심 정렬뿐이라 선이 조금 엇갈릴 수 있어요. 용어가 수십 개를 넘으면 정식 층 배치로 바꿔요.
 */
export function layoutOntology(graph: OntologyGraphData): OntologyLayout {
  const terms: OntologyGraphNode[] = graph.nodes.filter((node: OntologyGraphNode): boolean => node.kind === NodeKind.TERM);
  const parents: Map<string, string[]> = new Map(terms.map((node: OntologyGraphNode): [string, string[]] => [node.id, []]));
  const ringOf: Map<string, string[]> = new Map(terms.map((node: OntologyGraphNode): [string, string[]] => [node.id, []]));
  const placedSkills: Set<string> = new Set();
  for (const edge of graph.edges) {
    if (edge.kind === EdgeKind.IS_A) {
      parents.get(edge.source)?.push(edge.target);
    } else if (!placedSkills.has(edge.source)) {
      // 스킬이 여러 용어에 붙어도 첫 용어 둘레에만 둔다
      placedSkills.add(edge.source);
      ringOf.get(edge.target)?.push(edge.source);
    }
  }
  // 순환이 있어도 끝나게 지나는 중인 용어는 0 층으로 본다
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
    // 상위 용어가 있으면 그 x 의 평균 아래에 두고 싶다. 맨 위 층은 용어집 순서 그대로다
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
    // 맨 위(12시)와 맨 아래(6시)는 상위, 하위 용어로 가는 선이 지나는 자리다. 양옆으로 점 하나가 선에 닿지 않을 만큼 비우고, 남은 오른쪽과 왼쪽 호에 점을 나눠 둔다
    const gap: number = Math.asin(RING_CLEARANCE / radius);
    const arc: number = Math.PI - 2 * gap;
    ring.forEach((skillId: string, index: number): void => {
      // 고리 한 바퀴에서 이 점의 자리(0~1). 반의반 칸 밀어 호의 끝에 몰리지 않게 한다
      const turn: number = (index + 0.25) / ring.length;
      const angle: number = turn < 0.5 ? -Math.PI / 2 + gap + 2 * turn * arc : Math.PI / 2 + gap + 2 * (turn - 0.5) * arc;
      points.set(skillId, { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) });
    });
  }
  return { points: points, labelY: labelY, width: Math.max(width, 2 * PADDING), height: y - ROW_GAP + PADDING };
}
