import { type JSX, useId } from "react";

import type { SkillNode } from "@/features/skills/types/skill-node";
import type { OntologyDot, OntologyDrawing, OntologyLine } from "@/features/skills/utils/ontology-drawing";
import { EdgeKind, NodeKind } from "@/features/skills/utils/ontology-graph";
import styles from "./ontology-graph.module.css";

interface OntologyPictureProps {
  readonly drawing: OntologyDrawing;
  // 그림이 무엇인지 화면 낭독기에 알리는 한 문장
  readonly summary: string;
  readonly onOpenSkill: (skill: SkillNode) => void;
}

/** 분류 그래프의 그림입니다. 용어를 큰 점, 스킬을 작은 점으로 찍고 선으로 잇습니다. */
export function OntologyPicture({ drawing, summary, onOpenSkill }: OntologyPictureProps): JSX.Element {
  // url(#…) 에 쓸 수 있게 useId 의 기호를 뺀다
  const markerId: string = `ontology-arrow-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    // 좁은 화면에서는 그림을 줄이지 않고 옆으로 밀어서 본다. 줄이면 용어 이름을 읽을 수 없다
    <div className={styles.scroll} tabIndex={0} role="group" aria-label="분류 그래프. 화면이 좁으면 옆으로 밀어서 볼 수 있어요">
      {/* 그림 폭의 아래 끝은 배치가 정한 값이다. min-width 를 받는 SVG 속성이 없어 style 로 준다 */}
      <svg
        className={styles.graph}
        style={{ minWidth: drawing.width }}
        viewBox={`0 0 ${drawing.width} ${drawing.height}`}
        role="img"
        aria-label={summary}
      >
        <defs>
          {[false, true].map((isMatched: boolean): JSX.Element => (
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
        {drawing.lines.map((line: OntologyLine): JSX.Element => (
          <line
            key={`${line.edge.source}\n${line.edge.target}`}
            className={styles.edge}
            data-kind={line.edge.kind}
            data-matched={line.edge.isMatched ? "true" : undefined}
            x1={line.start.x}
            y1={line.start.y}
            x2={line.end.x}
            y2={line.end.y}
            markerEnd={line.edge.kind === EdgeKind.IS_A ? `url(#${markerId}-${line.edge.isMatched ? "on" : "off"})` : undefined}
          />
        ))}
        {drawing.dots.map((dot: OntologyDot): JSX.Element => {
          const skill: SkillNode | null = dot.node.skill;
          return (
            <g
              key={dot.node.id}
              className={styles.node}
              data-kind={dot.node.kind}
              data-matched={dot.node.isMatched ? "true" : undefined}
              onClick={skill === null ? undefined : (): void => onOpenSkill(skill)}
            >
              <title>{dot.node.title}</title>
              {skill === null ? null : <circle className={styles.hit} cx={dot.point.x} cy={dot.point.y} r={10} />}
              <circle className={styles.dot} cx={dot.point.x} cy={dot.point.y} r={dot.radius} />
              {dot.node.kind === NodeKind.TERM
                ? <text className={styles.label} x={dot.point.x} y={dot.labelY}>{dot.node.label}</text>
                : null}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
