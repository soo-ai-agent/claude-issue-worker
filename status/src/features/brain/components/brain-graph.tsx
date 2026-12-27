import { Fragment, useState } from "react";

import { Button } from "@/components/ui/button";
import { BrainGraphLegend } from "@/features/brain/components/brain-graph-legend";
import { BrainGraphNode } from "@/features/brain/components/brain-graph-node";
import { useBrainGraph, VIEW_HEIGHT, VIEW_WIDTH } from "@/features/brain/hooks/use-brain-graph";
import { useGraphMove } from "@/features/brain/hooks/use-graph-move";
import type { BrainGraph } from "@/features/brain/types/brain-graph";
import styles from "./brain-graph.module.css";

export function BrainGraphView({
  graph,
  onOpen,
}: {
  graph: BrainGraph;
  onOpen: (path: string) => void;
}) {
  const move = useGraphMove();
  const [activeId, setActiveId] = useState<string | null>(null);
  const layout = useBrainGraph(graph);
  const activeIds = activeId === null ? null : (layout.neighbours.get(activeId) ?? null);

  return (
    <div className={styles.wrap}>
      <svg
        ref={move.svgRef}
        className={styles.graph}
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        role="group"
        aria-label={`노트 그래프 — 노트 ${graph.nodes.length}개, 링크 ${graph.edges.length}개`}
      >
        <rect
          className={styles.background}
          width={VIEW_WIDTH}
          height={VIEW_HEIGHT}
          onPointerDown={move.startDrag}
          onPointerMove={move.drag}
          onPointerUp={move.endDrag}
          onPointerCancel={move.endDrag}
        />
        <g
          transform={`translate(${move.position.x} ${move.position.y}) scale(${move.position.scale})`}
        >
          {graph.edges.map((edge) => {
            const key = `${edge.source}\n${edge.target}`;
            const source = layout.points.get(edge.source);
            const target = layout.points.get(edge.target);
            if (source === undefined || target === undefined) {
              return <Fragment key={key} />;
            }
            const isActive = edge.source === activeId || edge.target === activeId;
            return (
              <line
                key={key}
                className={styles.edge}
                data-active={isActive ? "true" : undefined}
                data-dimmed={activeId !== null && !isActive ? "true" : undefined}
                x1={source.x}
                y1={source.y}
                x2={target.x}
                y2={target.y}
              />
            );
          })}
          {graph.nodes.map((node) => {
            const point = layout.points.get(node.id);
            if (point === undefined) {
              return <Fragment key={node.id} />;
            }
            return (
              <BrainGraphNode
                key={node.id}
                node={node}
                point={point}
                layout={layout}
                activeIds={activeIds}
                onActiveChange={setActiveId}
                onOpen={onOpen}
              />
            );
          })}
        </g>
      </svg>
      <div className={styles.footer}>
        <BrainGraphLegend folders={layout.folders} hasGhosts={layout.hasGhosts} />
        {move.isMoved ? (
          <Button onClick={move.reset}>처음 크기로</Button>
        ) : (
          <span className={styles.hint}>
            {layout.hasWheel ? "휠로 확대, 빈 곳을 끌어 옮겨요" : "빈 곳을 끌어 옮겨요"}
          </span>
        )}
      </div>
    </div>
  );
}
