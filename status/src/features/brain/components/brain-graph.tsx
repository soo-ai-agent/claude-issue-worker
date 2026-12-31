import { type KeyboardEvent, useMemo, useState, type JSX } from "react";

import { BRAIN_FOLDER } from "@/config/engine";
import { GraphCanvas } from "@/features/brain/components/graph-canvas";
import { findHubId, findLinkedIds } from "@/features/brain/utils/graph";
import { getLabelY, getNodeRadius, pickLabelledIds } from "@/features/brain/utils/graph-labels";
import { fitToView, makeGraphLayout } from "@/features/brain/utils/graph-layout";
import styles from "./brain-graph.module.css";
import type { BrainGraph } from "@/features/brain/types/brain-graph";
import type { GraphNode } from "@/features/brain/types/graph-node";
import type { GraphEdge } from "@/types/graph-edge";
import type { Point } from "@/types/point";
import baseStyles from "@/components/ui/base.module.css";

// brain-graph.module.css 에 적은 data-color 규칙의 수와 같아야 한다
const COLOR_COUNT: number = 8;
const SMALLEST_HIT_RADIUS: number = 18;

export function BrainGraphView({ graph, onOpen }: { graph: BrainGraph; onOpen: (path: string) => void }): JSX.Element {
  const [activeId, setActiveId] = useState<string>();
  const points: Map<string, Point> = useMemo((): Map<string, Point> => {
    const ids: string[] = graph.nodes.map((node: GraphNode): string => node.id);
    return fitToView(makeGraphLayout(ids, graph.edges));
  }, [graph]);

  const hubId: string | undefined = findHubId(graph.nodes);
  const folders: string[] = getFolders(graph.nodes);
  const activeIds: Set<string> | undefined = findLinkedIds(graph, activeId);
  const labelledIds: Set<string> = activeIds ?? pickLabelledIds(graph.nodes, points, hubId);

  return (
    <GraphCanvas
      label={`노트 그래프 — 노트 ${graph.nodes.length}개, 링크 ${graph.edges.length}개`}
      legend={<Legend folders={folders} hasGhosts={graph.nodes.some((node: GraphNode): boolean => node.isGhost)} />}
    >
      {graph.edges.map(
        (edge: GraphEdge): JSX.Element => (
          <GraphLine key={`${edge.source}\n${edge.target}`} edge={edge} points={points} activeId={activeId} />
        ),
      )}
      {graph.nodes.map(
        (node: GraphNode): JSX.Element => (
          <GraphDot
            key={node.id}
            node={node}
            point={points.get(node.id)}
            color={node.isGhost ? undefined : getFolderColor(folders, node.folder)}
            isHub={node.id === hubId}
            isDimmed={activeIds !== undefined && !activeIds.has(node.id)}
            hasLabel={labelledIds.has(node.id)}
            onActiveChange={setActiveId}
            onOpen={onOpen}
          />
        ),
      )}
    </GraphCanvas>
  );
}

function GraphLine({ edge, points, activeId }: { edge: GraphEdge; points: Map<string, Point>; activeId: string | undefined }): JSX.Element {
  const source: Point | undefined = points.get(edge.source);
  const target: Point | undefined = points.get(edge.target);
  if (source === undefined || target === undefined) {
    return <></>;
  }
  const isActive: boolean = edge.source === activeId || edge.target === activeId;
  const isDimmed: boolean = activeId !== undefined && !isActive;
  return <line className={styles.edge} data-active={isActive ? "true" : undefined} data-dimmed={isDimmed ? "true" : undefined} x1={source.x} y1={source.y} x2={target.x} y2={target.y} />;
}

interface GraphDotProps {
  node: GraphNode;
  point: Point | undefined;
  color: string | undefined;
  isHub: boolean;
  isDimmed: boolean;
  hasLabel: boolean;
  onActiveChange: (id: string | undefined) => void;
  onOpen: (path: string) => void;
}

function GraphDot({ node, point, color, isHub, isDimmed, hasLabel, onActiveChange, onOpen }: GraphDotProps): JSX.Element {
  if (point === undefined) {
    return <></>;
  }
  const radius: number = getNodeRadius(node);
  const linkProps = {
    tabIndex: 0,
    role: "link",
    "aria-label": `${node.name} 노트 열기, 링크 ${node.linkCount}개`,
    onClick: (): void => onOpen(node.id),
    onKeyDown: (event: KeyboardEvent): void => {
      if (event.key === "Enter") {
        onOpen(node.id);
      }
    },
  };
  return (
    <g
      className={styles.node}
      data-dimmed={isDimmed ? "true" : undefined}
      data-hub={isHub ? "true" : undefined}
      {...(node.isGhost ? {} : linkProps)}
      onMouseEnter={(): void => onActiveChange(node.id)}
      onMouseLeave={(): void => onActiveChange(undefined)}
      onFocus={(): void => onActiveChange(node.id)}
      onBlur={(): void => onActiveChange(undefined)}
    >
      <title>{node.isGhost ? `${node.name} (아직 없는 노트)` : `${node.name} · ${node.id}`}</title>
      <circle className={styles.hit} cx={point.x} cy={point.y} r={Math.max(radius, SMALLEST_HIT_RADIUS)} />
      <circle className={styles.dot} data-color={color} data-ghost={node.isGhost ? "true" : undefined} cx={point.x} cy={point.y} r={radius} />
      {hasLabel ? (
        <text className={styles.label} x={point.x} y={getLabelY(node, point)}>
          {node.name}
        </text>
      ) : (
        <></>
      )}
    </g>
  );
}

function Legend({ folders, hasGhosts }: { folders: string[]; hasGhosts: boolean }): JSX.Element {
  return (
    <ul className={styles.legend} aria-label="색 범례">
      {folders.map(
        (folder: string): JSX.Element => (
          <li key={folder}>
            <span className={styles.swatch} data-color={getFolderColor(folders, folder)} />
            {folder === "" ? <span>{BRAIN_FOLDER}/ 바로 아래</span> : <span className={baseStyles.data}>{folder}/</span>}
          </li>
        ),
      )}
      {hasGhosts ? (
        <li>
          <span className={styles.swatch} data-ghost="true" />
          아직 없는 노트
        </li>
      ) : (
        <></>
      )}
    </ul>
  );
}

function getFolders(nodes: readonly GraphNode[]): string[] {
  const notes: GraphNode[] = nodes.filter((node: GraphNode): boolean => !node.isGhost);
  return [...new Set(notes.map((note: GraphNode): string => note.folder))].sort();
}

function getFolderColor(folders: readonly string[], folder: string): string {
  return folder === "" ? "root" : String(folders.indexOf(folder) % COLOR_COUNT);
}
