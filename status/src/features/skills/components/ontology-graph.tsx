import { type JSX, useId, useMemo, useState } from "react";

import type { GraphEdge, Point } from "@/features/brain/types/brain";
import type { RecommendedSkill, SkillNode, Term, Vocabulary } from "@/features/skills/types/ontology";
import tableStyles from "@styles/components/ui/data-table.module.css";
import styles from "@styles/features/skills/components/ontology-graph.module.css";

const PADDING: number = 40;
// 층 사이 세로 간격과, 같은 층 이웃 용어 사이에 더 띄울 간격
const ROW_GAP: number = 70;
const COLUMN_GAP: number = 36;
// 스킬을 용어 둘레에 두르는 고리. 스킬이 많을수록 넓힌다
const RING_MIN: number = 30;
const RING_STEP: number = 13;
const TERM_RADIUS: number = 9;
const SKILL_RADIUS: number = 4;
// 배치가 노드 쌍을 모두 보므로(O(n²)) 이보다 많으면 그리지 않고 표로 보게 한다
const MAX_NODES: number = 300;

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
  ].filter((line: string) => line !== "").join("\n");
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
export function buildOntologyGraph(
  vocabulary: Vocabulary,
  skills: readonly SkillNode[],
  projectTermIds: ReadonlySet<string>,
  recommended: readonly RecommendedSkill[],
  termsOnly: boolean,
): OntologyGraphData {
  const termIds: Set<string> = new Set(vocabulary.terms.map((term: Term) => term.id));
  const recommendedKeys: Set<string> = new Set(recommended.map((item: RecommendedSkill) => skillKey(item.skill)));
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
    .filter((parent: string) => termIds.has(parent))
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
      title: [skillKey(skill), skill.description].filter((line: string) => line !== "").join("\n"),
      isMatched: isMatched,
      skill: skill,
    });
    for (const term of [...new Set(skill.appliesTo)].filter((termId: string) => termIds.has(termId))) {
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
  readonly width: number;
  readonly height: number;
}

/**
 * 층 배치입니다. 상위가 없는 용어를 맨 위 층에, 하위 용어를 아래 층에 두고, 스킬은 첫 용어의 둘레에 고리로 두릅니다.
 * 같은 층에서는 상위 용어들의 가운데로 끌어 선이 덜 엇갈리게 합니다.
 * ponytail: 층 안 순서는 한 번의 무게중심 정렬뿐이라 선이 조금 엇갈릴 수 있어요. 용어가 수십 개를 넘으면 정식 층 배치로 바꿔요.
 */
export function layoutOntology(graph: OntologyGraphData): OntologyLayout {
  const terms: OntologyGraphNode[] = graph.nodes.filter((node: OntologyGraphNode) => node.kind === NodeKind.TERM);
  const parents: Map<string, string[]> = new Map(terms.map((node: OntologyGraphNode) => [node.id, []]));
  const ringOf: Map<string, string[]> = new Map(terms.map((node: OntologyGraphNode) => [node.id, []]));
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
      const xs: number[] = (parents.get(id) ?? []).flatMap((parent: string) => points.get(parent)?.x ?? []);
      if (xs.length > 0) {
        wanted.set(id, xs.reduce((a: number, b: number) => a + b, 0) / xs.length);
      }
    }
    const ordered: string[] = row.toSorted((a: string, b: string) => (wanted.get(a) ?? 0) - (wanted.get(b) ?? 0));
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
  for (const [termId, ring] of ringOf) {
    const center: Point | undefined = points.get(termId);
    if (center === undefined) {
      continue;
    }
    const radius: number = ringRadius(termId);
    ring.forEach((skillId: string, index: number) => {
      const angle: number = (2 * Math.PI * index) / ring.length - Math.PI / 2;
      points.set(skillId, { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) });
    });
  }
  return { points: points, width: Math.max(width, 2 * PADDING), height: y - ROW_GAP + PADDING };
}

function radiusOf(node: OntologyGraphNode): number {
  return node.kind === NodeKind.TERM ? TERM_RADIUS : SKILL_RADIUS;
}

// 화살표 끝이 점 테두리에 닿게 선 끝을 반지름만큼 당긴다
function shorten(from: Point, to: Point, by: number): Point {
  const length: number = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return { x: to.x - ((to.x - from.x) / length) * by, y: to.y - ((to.y - from.y) / length) * by };
}

interface OntologyGraphProps {
  readonly vocabulary: Vocabulary;
  readonly skills: readonly SkillNode[];
  readonly projectTermIds: ReadonlySet<string>;
  readonly recommended: readonly RecommendedSkill[];
  readonly onOpenSkill: (skill: SkillNode) => void;
}

/** 용어를 큰 점, 스킬을 작은 점으로 그리고 is-a 와 applies-to 를 선으로 잇습니다. 이 저장소의 용어와 추천 스킬만 밝게 둡니다. */
export function OntologyGraph({ vocabulary, skills, projectTermIds, recommended, onOpenSkill }: OntologyGraphProps): JSX.Element {
  const [termsOnly, setTermsOnly] = useState<boolean>(false);
  // url(#…) 에 쓸 수 있게 useId 의 기호를 뺀다
  const markerId: string = `ontology-arrow-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const graph: OntologyGraphData = useMemo(
    () => buildOntologyGraph(vocabulary, skills, projectTermIds, recommended, termsOnly),
    [vocabulary, skills, projectTermIds, recommended, termsOnly],
  );
  const isTooLarge: boolean = graph.nodes.length > MAX_NODES;
  const layout: OntologyLayout = useMemo(() => layoutOntology(graph), [graph]);
  const points: Map<string, Point> = layout.points;
  const nodeById: Map<string, OntologyGraphNode> = new Map(graph.nodes.map((node: OntologyGraphNode) => [node.id, node]));
  const skillCount: Map<string, number> = new Map();
  for (const skill of skills) {
    for (const termId of new Set(skill.appliesTo)) {
      skillCount.set(termId, (skillCount.get(termId) ?? 0) + 1);
    }
  }
  const labelOf: Map<string, string> = new Map(vocabulary.terms.map((term: Term) => [term.id, term.label]));
  const summary: string = `분류 그래프 — 용어 ${vocabulary.terms.length}개 중 이 저장소에 맞는 용어 ${projectTermIds.size}개, `
    + `스킬 ${skills.length}개 중 추천 스킬 ${recommended.length}개`;

  return (
    <div className={styles.wrap}>
      {isTooLarge
        ? (
          <p className={styles.tooLarge}>
            점이 <span className="data">{graph.nodes.length}개</span>로 많아 그래프를 그리지 않아요.
            {termsOnly ? " 아래 표로 보세요." : " 용어만 보기를 켜거나 아래 표로 보세요."}
          </p>
        )
        : (
          <svg className={styles.graph} viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label={summary}>
            <defs>
              {[false, true].map((isMatched: boolean) => (
                <marker
                  key={String(isMatched)}
                  id={`${markerId}-${isMatched ? "on" : "off"}`}
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <path className={styles.arrow} data-matched={isMatched ? "true" : undefined} d="M0,0 L10,5 L0,10 z" />
                </marker>
              ))}
            </defs>
            {graph.edges.map((edge: OntologyGraphEdge) => {
              const source: Point | undefined = points.get(edge.source);
              const target: Point | undefined = points.get(edge.target);
              const targetNode: OntologyGraphNode | undefined = nodeById.get(edge.target);
              if (source === undefined || target === undefined || targetNode === undefined) {
                return null;
              }
              const end: Point = edge.kind === EdgeKind.IS_A ? shorten(source, target, radiusOf(targetNode) + 1) : target;
              return (
                <line
                  key={`${edge.source}\n${edge.target}`}
                  className={styles.edge}
                  data-kind={edge.kind}
                  data-matched={edge.isMatched ? "true" : undefined}
                  x1={source.x}
                  y1={source.y}
                  x2={end.x}
                  y2={end.y}
                  markerEnd={edge.kind === EdgeKind.IS_A ? `url(#${markerId}-${edge.isMatched ? "on" : "off"})` : undefined}
                />
              );
            })}
            {graph.nodes.map((node: OntologyGraphNode) => {
              const point: Point | undefined = points.get(node.id);
              if (point === undefined) {
                return null;
              }
              const skill: SkillNode | null = node.skill;
              return (
                <g
                  key={node.id}
                  className={styles.node}
                  data-kind={node.kind}
                  data-matched={node.isMatched ? "true" : undefined}
                  onClick={skill === null ? undefined : (): void => onOpenSkill(skill)}
                >
                  <title>{node.title}</title>
                  {skill === null ? null : <circle className={styles.hit} cx={point.x} cy={point.y} r={10} />}
                  <circle className={styles.dot} cx={point.x} cy={point.y} r={radiusOf(node)} />
                  {node.kind === NodeKind.TERM
                    ? <text className={styles.label} x={point.x} y={point.y + TERM_RADIUS + 13}>{node.label}</text>
                    : null}
                </g>
              );
            })}
          </svg>
        )}
      <div className={styles.footer}>
        <ul className={styles.legend} aria-label="범례">
          <li><span className={styles.swatch} data-kind="term" data-matched="true" />이 저장소의 용어</li>
          <li><span className={styles.swatch} data-kind="term" />다른 용어</li>
          <li><span className={styles.swatch} data-kind="skill" data-matched="true" />추천 스킬</li>
          <li><span className={styles.swatch} data-kind="skill" />다른 스킬</li>
          <li><span className={styles.line} data-kind={EdgeKind.IS_A} />상위 용어(is-a)</li>
          <li><span className={styles.line} data-kind={EdgeKind.APPLIES_TO} />applies-to</li>
          <li><span className={styles.line} data-kind={EdgeKind.GROUP} />그룹 이름으로 대신함</li>
        </ul>
        {skills.length === 0
          ? null
          : (
            <label className={styles.toggle}>
              <input type="checkbox" checked={termsOnly} onChange={(event): void => setTermsOnly(event.target.checked)} />
              용어만 보기
            </label>
          )}
      </div>
      <details className={styles.details}>
        <summary>표로 보기</summary>
        <div className={tableStyles.scroll}>
          <table className={tableStyles.table}>
            <thead>
              <tr>
                <th scope="col">용어</th>
                <th scope="col">상위 용어</th>
                <th scope="col">스킬 수</th>
                <th scope="col">이 저장소</th>
              </tr>
            </thead>
            <tbody>
              {vocabulary.terms.map((term: Term) => (
                <tr key={term.id}>
                  <td>{term.label} <code className={tableStyles.meta}>{term.id}</code></td>
                  <td>{term.isA.length === 0 ? "-" : [...new Set(term.isA)].map((id: string) => labelOf.get(id) ?? id).join(", ")}</td>
                  <td>{skillCount.get(term.id) ?? 0}</td>
                  <td>{projectTermIds.has(term.id) ? "맞음" : "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
