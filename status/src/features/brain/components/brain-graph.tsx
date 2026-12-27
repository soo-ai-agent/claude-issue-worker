// 노트 그래프를 그린다. 점은 노트, 선은 노트 사이의 링크, 색은 노트가 든 폴더다
import { type KeyboardEvent, useMemo, useState } from "react";

import { BRAIN_FOLDER } from "@/config/engine";
import { GraphCanvas } from "@/features/brain/components/graph-canvas";
import { findHubId, findLinkedIds } from "@/features/brain/utils/graph";
import { getLabelY, getNodeRadius, pickLabelledIds } from "@/features/brain/utils/graph-labels";
import { fitToView, layoutGraph } from "@/features/brain/utils/graph-layout";
import styles from "./brain-graph.module.css";
import type { BrainGraph, GraphNode } from "@/features/brain/types";
import type { GraphEdge, Point } from "@/types/shared";

// brain-graph.module.css 에 적은 data-color 규칙의 수와 같아야 한다
const COLOR_COUNT = 8;
const SMALLEST_HIT_RADIUS = 18;

export function BrainGraphView({
  graph,
  onOpen,
}: {
  graph: BrainGraph;
  onOpen: (path: string) => void;
}) {
  // 마우스나 키보드로 가리키고 있는 점
  const [activeId, setActiveId] = useState<string>();
  // 자리 계산은 오래 걸려서 그래프가 바뀔 때만 다시 한다
  const points = useMemo(() => {
    const ids = graph.nodes.map((node) => node.id);
    return fitToView(layoutGraph(ids, graph.edges));
  }, [graph]);

  const hubId = findHubId(graph.nodes);
  const folders = getFolders(graph.nodes);
  const activeIds = findLinkedIds(graph, activeId);
  // 가리키는 점이 있으면 그 둘레의 이름만, 없으면 링크가 많은 노트의 이름을 보인다
  const labelledIds = activeIds ?? pickLabelledIds(graph.nodes, points, hubId);

  return (
    <GraphCanvas
      label={`노트 그래프 — 노트 ${graph.nodes.length}개, 링크 ${graph.edges.length}개`}
      legend={<Legend folders={folders} hasGhosts={graph.nodes.some((node) => node.isGhost)} />}
    >
      {graph.edges.map((edge) => (
        <GraphLine
          key={`${edge.source}\n${edge.target}`}
          edge={edge}
          points={points}
          activeId={activeId}
        />
      ))}
      {graph.nodes.map((node) => (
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
      ))}
    </GraphCanvas>
  );
}

function GraphLine({
  edge,
  points,
  activeId,
}: {
  edge: GraphEdge;
  points: Map<string, Point>;
  activeId: string | undefined;
}) {
  const source = points.get(edge.source);
  const target = points.get(edge.target);
  if (source === undefined || target === undefined) {
    return null;
  }
  const isActive = edge.source === activeId || edge.target === activeId;
  const isDimmed = activeId !== undefined && !isActive;
  return (
    <line
      className={styles.edge}
      data-active={isActive ? "true" : undefined}
      data-dimmed={isDimmed ? "true" : undefined}
      x1={source.x}
      y1={source.y}
      x2={target.x}
      y2={target.y}
    />
  );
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

function GraphDot({
  node,
  point,
  color,
  isHub,
  isDimmed,
  hasLabel,
  onActiveChange,
  onOpen,
}: GraphDotProps) {
  if (point === undefined) {
    return null;
  }
  const radius = getNodeRadius(node);
  const linkProps = {
    tabIndex: 0,
    role: "link",
    "aria-label": `${node.name} 노트 열기, 링크 ${node.linkCount}개`,
    onClick: () => onOpen(node.id),
    onKeyDown: (event: KeyboardEvent) => {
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
      // 아직 없는 노트는 열 수 없으므로 링크로 만들지 않는다
      {...(node.isGhost ? {} : linkProps)}
      onMouseEnter={() => onActiveChange(node.id)}
      onMouseLeave={() => onActiveChange(undefined)}
      onFocus={() => onActiveChange(node.id)}
      onBlur={() => onActiveChange(undefined)}
    >
      <title>{node.isGhost ? `${node.name} (아직 없는 노트)` : `${node.name} · ${node.id}`}</title>
      <circle
        className={styles.hit}
        cx={point.x}
        cy={point.y}
        r={Math.max(radius, SMALLEST_HIT_RADIUS)}
      />
      <circle
        className={styles.dot}
        data-color={color}
        data-ghost={node.isGhost ? "true" : undefined}
        cx={point.x}
        cy={point.y}
        r={radius}
      />
      {hasLabel && (
        <text className={styles.label} x={point.x} y={getLabelY(node, point)}>
          {node.name}
        </text>
      )}
    </g>
  );
}

function Legend({ folders, hasGhosts }: { folders: string[]; hasGhosts: boolean }) {
  return (
    <ul className={styles.legend} aria-label="색 범례">
      {folders.map((folder) => (
        <li key={folder}>
          <span className={styles.swatch} data-color={getFolderColor(folders, folder)} />
          {folder === "" ? (
            <span>{BRAIN_FOLDER}/ 바로 아래</span>
          ) : (
            <span className="data">{folder}/</span>
          )}
        </li>
      ))}
      {hasGhosts && (
        <li>
          <span className={styles.swatch} data-ghost="true" />
          아직 없는 노트
        </li>
      )}
    </ul>
  );
}

function getFolders(nodes: GraphNode[]): string[] {
  const notes = nodes.filter((node) => !node.isGhost);
  return [...new Set(notes.map((note) => note.folder))].sort();
}

function getFolderColor(folders: string[], folder: string): string {
  return folder === "" ? "root" : String(folders.indexOf(folder) % COLOR_COUNT);
}
