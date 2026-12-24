import { type JSX, useId, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { skillPath } from "@/config/dashboard";

import type { Point } from "@/features/brain/types/brain";
import type { RecommendedSkill, SkillNode, Term, Vocabulary } from "@/features/skills/types/ontology";
import {
  buildOntologyGraph, EdgeKind, layoutOntology, NodeKind, type OntologyGraphData, type OntologyGraphEdge, type OntologyGraphNode, type OntologyLayout,
  SKILL_RADIUS, TERM_RADIUS,
} from "@/features/skills/utils/ontology-graph";
import tableStyles from "@styles/components/ui/data-table.module.css";
import styles from "@styles/features/skills/components/ontology-graph.module.css";

// 배치가 노드 쌍을 모두 보므로(O(n²)) 이보다 많으면 그리지 않고 표로 보게 한다
const MAX_NODES: number = 300;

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
  // 용어마다 붙은 스킬. 그래프의 점은 마우스로만 누를 수 있어, 표에 같은 스킬을 링크로 둔다
  const skillsOf: Map<string, SkillNode[]> = new Map();
  for (const skill of skills) {
    for (const termId of new Set(skill.appliesTo)) {
      skillsOf.set(termId, [...(skillsOf.get(termId) ?? []), skill]);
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
          // 좁은 화면에서는 그림을 줄이지 않고 옆으로 밀어서 본다. 줄이면 용어 이름을 읽을 수 없다
          <div className={styles.scroll} tabIndex={0} role="group" aria-label="분류 그래프. 화면이 좁으면 옆으로 밀어서 볼 수 있어요">
            <svg
              className={styles.graph}
              style={{ minWidth: layout.width }}
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              role="img"
              aria-label={summary}
            >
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
                      ? <text className={styles.label} x={point.x} y={layout.labelY.get(node.id) ?? point.y}>{node.label}</text>
                      : null}
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      <div className={styles.footer}>
        <ul className={styles.legend} aria-label="범례">
          <li><span className={styles.swatch} data-kind="term" data-matched="true" />이 저장소의 용어</li>
          <li><span className={styles.swatch} data-kind="term" />다른 용어</li>
          <li><span className={styles.swatch} data-kind="skill" data-matched="true" />추천 스킬</li>
          <li><span className={styles.swatch} data-kind="skill" />다른 스킬</li>
          <li><span className={styles.line} data-kind={EdgeKind.IS_A} />상위 용어</li>
          <li><span className={styles.line} data-kind={EdgeKind.APPLIES_TO} />스킬이 적은 용어</li>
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
                <th scope="col">스킬</th>
                <th scope="col">이 저장소</th>
              </tr>
            </thead>
            <tbody>
              {vocabulary.terms.map((term: Term) => (
                <tr key={term.id}>
                  <td>{term.label} <code className={tableStyles.meta}>{term.id}</code></td>
                  <td>{term.isA.length === 0 ? "-" : [...new Set(term.isA)].map((id: string) => labelOf.get(id) ?? id).join(", ")}</td>
                  <td>{skillsOf.get(term.id)?.length ?? 0}</td>
                  <td className={tableStyles.wrap}>
                    {skillsOf.get(term.id) === undefined
                      ? "-"
                      : (
                        <ul className={styles.skillLinks}>
                          {skillsOf.get(term.id)?.map((skill: SkillNode) => (
                            <li key={`${skill.group}/${skill.name}`}><Link to={skillPath(skill.group, skill.name)}>{skill.name}</Link></li>
                          ))}
                        </ul>
                      )}
                  </td>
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
