import { useId, type JSX } from "react";

import type { OntologyDot, OntologyDrawing, OntologyLine } from "@/features/skills/utils/ontology-drawing";
import { EdgeKind, NodeKind } from "@/features/skills/utils/ontology-graph";
import styles from "./ontology-graph.module.css";
import type { SkillNode } from "@/features/skills/types";

const SKILL_HIT_RADIUS: number = 10;

interface OntologyPictureProps {
  drawing: OntologyDrawing;
  summary: string;
  onOpenSkill: (skill: SkillNode) => void;
}

export function OntologyPicture({ drawing, summary, onOpenSkill }: OntologyPictureProps): JSX.Element {
  // useId 가 붙이는 기호는 SVG 의 url(#…) 에서 읽히지 않는다
  const arrowId: string = `ontology-arrow-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const plainArrowId: string = `${arrowId}-off`;
  const matchedArrowId: string = `${arrowId}-on`;

  function getArrow(kind: EdgeKind, isMatched: boolean): string {
    if (kind !== EdgeKind.IS_A) {
      return "none";
    }
    return isMatched ? `url(#${matchedArrowId})` : `url(#${plainArrowId})`;
  }

  return (
    <div className={styles.scroll} tabIndex={0} role="group" aria-label="분류 그래프. 화면이 좁으면 옆으로 밀어서 볼 수 있어요">
      <svg className={styles.graph} style={{ minWidth: drawing.width }} viewBox={`0 0 ${drawing.width} ${drawing.height}`} role="img" aria-label={summary}>
        <defs>
          <ArrowHead id={plainArrowId} isMatched={false} />
          <ArrowHead id={matchedArrowId} isMatched={true} />
        </defs>
        {drawing.lines.map(
          ({ edge, start, end }: OntologyLine): JSX.Element => (
            <line
              key={`${edge.source}\n${edge.target}`}
              className={styles.edge}
              data-kind={edge.kind}
              data-matched={edge.isMatched}
              x1={start.x}
              y1={start.y}
              x2={end.x}
              y2={end.y}
              markerEnd={getArrow(edge.kind, edge.isMatched)}
            />
          ),
        )}
        {drawing.dots.map(
          (dot: OntologyDot): JSX.Element => (
            <Dot key={dot.node.id} dot={dot} onOpenSkill={onOpenSkill} />
          ),
        )}
      </svg>
    </div>
  );
}

function ArrowHead({ id, isMatched }: { id: string; isMatched: boolean }): JSX.Element {
  return (
    <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path className={styles.arrow} data-matched={isMatched} d="M0,0 L10,5 L0,10 z" />
    </marker>
  );
}

function Dot({ dot, onOpenSkill }: { dot: OntologyDot; onOpenSkill: (skill: SkillNode) => void }): JSX.Element {
  const { node, point }: OntologyDot = dot;
  if (node.kind === NodeKind.SKILL) {
    return (
      <g className={styles.node} data-kind={node.kind} data-matched={node.isMatched} onClick={(): void => onOpenSkill(node.skill)}>
        <title>{node.title}</title>
        <circle className={styles.hit} cx={point.x} cy={point.y} r={SKILL_HIT_RADIUS} />
        <circle className={styles.dot} cx={point.x} cy={point.y} r={dot.radius} />
      </g>
    );
  }
  return (
    <g className={styles.node} data-kind={node.kind} data-matched={node.isMatched}>
      <title>{node.title}</title>
      <circle className={styles.dot} cx={point.x} cy={point.y} r={dot.radius} />
      <text className={styles.label} x={point.x} y={dot.labelY}>
        {node.label}
      </text>
    </g>
  );
}
