import { useId } from "react";

import type { SkillNode } from "@/features/skills/types/skill-node";
import type { OntologyDot, OntologyDrawing } from "@/features/skills/utils/ontology-drawing";
import { EdgeKind, NodeKind } from "@/features/skills/utils/ontology-graph";
import styles from "./ontology-graph.module.css";

const SKILL_HIT_RADIUS = 10;

function getArrowId(arrowName: string, isMatched: boolean): string {
  return `${arrowName}-${isMatched ? "on" : "off"}`;
}

function ArrowMarker({ arrowName, isMatched }: { arrowName: string; isMatched: boolean }) {
  return (
    <marker
      id={getArrowId(arrowName, isMatched)}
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

function OntologyDotView({
  dot,
  onOpenSkill,
}: {
  dot: OntologyDot;
  onOpenSkill: (skill: SkillNode) => void;
}) {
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
      {skill === null ? null : (
        <circle className={styles.hit} cx={point.x} cy={point.y} r={SKILL_HIT_RADIUS} />
      )}
      <circle className={styles.dot} cx={point.x} cy={point.y} r={dot.radius} />
      {node.kind === NodeKind.TERM ? (
        <text className={styles.label} x={point.x} y={dot.labelY}>
          {node.label}
        </text>
      ) : null}
    </g>
  );
}

interface OntologyPictureProps {
  drawing: OntologyDrawing;
  summary: string;
  onOpenSkill: (skill: SkillNode) => void;
}

export function OntologyPicture({ drawing, summary, onOpenSkill }: OntologyPictureProps) {
  // useId 가 붙이는 기호는 SVG 의 url(#…) 에서 읽히지 않는다
  const arrowName = `ontology-arrow-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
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
          <ArrowMarker arrowName={arrowName} isMatched={false} />
          <ArrowMarker arrowName={arrowName} isMatched={true} />
        </defs>
        {drawing.lines.map((line) => (
          <line
            key={`${line.edge.source}\n${line.edge.target}`}
            className={styles.edge}
            data-kind={line.edge.kind}
            data-matched={line.edge.isMatched ? "true" : undefined}
            x1={line.start.x}
            y1={line.start.y}
            x2={line.end.x}
            y2={line.end.y}
            markerEnd={
              line.edge.kind === EdgeKind.IS_A
                ? `url(#${getArrowId(arrowName, line.edge.isMatched)})`
                : undefined
            }
          />
        ))}
        {drawing.dots.map((dot) => (
          <OntologyDotView key={dot.node.id} dot={dot} onOpenSkill={onOpenSkill} />
        ))}
      </svg>
    </div>
  );
}
