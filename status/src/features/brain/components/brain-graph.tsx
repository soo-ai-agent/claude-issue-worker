import { Fragment, type JSX, useState } from "react";

import { Button } from "@/components/ui/button";
import { BrainGraphLegend } from "@/features/brain/components/brain-graph-legend";
import { BrainGraphNode } from "@/features/brain/components/brain-graph-node";
import { type BrainGraphLayout, useBrainGraph, VIEW_HEIGHT, VIEW_WIDTH } from "@/features/brain/hooks/use-brain-graph";
import { type GraphMove, useGraphMove } from "@/features/brain/hooks/use-graph-move";
import type { BrainGraph } from "@/features/brain/types/brain-graph";
import type { GraphNode } from "@/features/brain/types/graph-node";
import type { GraphEdge } from "@/types/graph-edge";
import type { Point } from "@/types/point";
import styles from "./brain-graph.module.css";

export function BrainGraphView({graph, onOpen}: { graph: BrainGraph; onOpen: (path: string) => void }): JSX.Element {
  const move: GraphMove = useGraphMove();
  const [activeId, setActiveId] = useState<string | null>(null);
  const layout: BrainGraphLayout = useBrainGraph(graph);
  const activeIds: ReadonlySet<string> | null = activeId === null ? null : layout.neighbours.get(activeId) ?? null;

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
        <g transform={`translate(${move.position.x} ${move.position.y}) scale(${move.position.scale})`}>
          {graph.edges.map((edge: GraphEdge): JSX.Element => {
            const key: string = `${edge.source}\n${edge.target}`;
            const source: Point | undefined = layout.points.get(edge.source);
            const target: Point | undefined = layout.points.get(edge.target);
            if (source === undefined || target === undefined) {
              return <Fragment key={key} />;
            }
            const isActive: boolean = edge.source === activeId || edge.target === activeId;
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
          {graph.nodes.map((node: GraphNode): JSX.Element => {
            const point: Point | undefined = layout.points.get(node.id);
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
        {move.isMoved
          ? <Button onClick={move.reset}>처음 크기로</Button>
          : <span className={styles.hint}>{layout.hasWheel ? "휠로 확대, 빈 곳을 끌어 옮겨요" : "빈 곳을 끌어 옮겨요"}</span>}
      </div>
    </div>
  );
}
