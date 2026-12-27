// 분류 그래프의 그림(SVG). 큰 점은 용어, 작은 점은 스킬, 화살표는 상위 용어를 가리킨다
import { useId } from "react";

import type { OntologyDot, OntologyDrawing } from "@/features/skills/utils/ontology-drawing";
import { EdgeKind, NodeKind } from "@/features/skills/utils/ontology-graph";
import styles from "./ontology-graph.module.css";
import type { SkillNode } from "@/features/skills/types";

// 스킬 점이 작아 누르기 어려우므로 이만큼 넓은 투명한 원을 덧댄다
const SKILL_HIT_RADIUS = 10;

interface OntologyPictureProps {
  drawing: OntologyDrawing;
  summary: string;
  onOpenSkill: (skill: SkillNode) => void;
}

export function OntologyPicture({ drawing, summary, onOpenSkill }: OntologyPictureProps) {
  // useId 가 붙이는 기호는 SVG 의 url(#…) 에서 읽히지 않는다
  const arrowId = `ontology-arrow-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const plainArrowId = `${arrowId}-off`;
  const matchedArrowId = `${arrowId}-on`;

  function getArrow(kind: EdgeKind, isMatched: boolean) {
    if (kind !== EdgeKind.IS_A) {
      return undefined;
    }
    return isMatched ? `url(#${matchedArrowId})` : `url(#${plainArrowId})`;
  }

  return (
    <div
      className={styles.scroll}
      tabIndex={0}
      role="group"
      aria-label="분류 그래프. 화면이 좁으면 옆으로 밀어서 볼 수 있어요"
    >
      <svg
        className={styles.graph}
        style={{ minWidth: drawing.width }}
        viewBox={`0 0 ${drawing.width} ${drawing.height}`}
        role="img"
        aria-label={summary}
      >
        <defs>
          <ArrowHead id={plainArrowId} isMatched={false} />
          <ArrowHead id={matchedArrowId} isMatched={true} />
        </defs>
        {drawing.lines.map(({ edge, start, end }) => (
          <line
            key={`${edge.source}\n${edge.target}`}
            className={styles.edge}
            data-kind={edge.kind}
            data-matched={edge.isMatched ? "true" : undefined}
            x1={start.x}
            y1={start.y}
            x2={end.x}
            y2={end.y}
            markerEnd={getArrow(edge.kind, edge.isMatched)}
          />
        ))}
        {drawing.dots.map((dot) => (
          <Dot key={dot.node.id} dot={dot} onOpenSkill={onOpenSkill} />
        ))}
      </svg>
    </div>
  );
}

function ArrowHead({ id, isMatched }: { id: string; isMatched: boolean }) {
  return (
    <marker
      id={id}
      viewBox="0 0 10 10"
      refX="9"
      refY="5"
      markerWidth="7"
      markerHeight="7"
      orient="auto-start-reverse"
    >
      <path
        className={styles.arrow}
        data-matched={isMatched ? "true" : undefined}
        d="M0,0 L10,5 L0,10 z"
      />
    </marker>
  );
}

function Dot({ dot, onOpenSkill }: { dot: OntologyDot; onOpenSkill: (skill: SkillNode) => void }) {
  const { node, point } = dot;
  const skill = node.skill;
  return (
    <g
      className={styles.node}
      data-kind={node.kind}
      data-matched={node.isMatched ? "true" : undefined}
      onClick={skill === null ? undefined : () => onOpenSkill(skill)}
    >
      <title>{node.title}</title>
      {skill !== null && (
        <circle className={styles.hit} cx={point.x} cy={point.y} r={SKILL_HIT_RADIUS} />
      )}
      <circle className={styles.dot} cx={point.x} cy={point.y} r={dot.radius} />
      {node.kind === NodeKind.TERM && (
        <text className={styles.label} x={point.x} y={dot.labelY}>
          {node.label}
        </text>
      )}
    </g>
  );
}
