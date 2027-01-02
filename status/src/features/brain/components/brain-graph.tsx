import { type KeyboardEvent, useMemo, useState, type JSX, type SVGProps } from "react";

import { BRAIN_FOLDER } from "@/config/engine";
import { GraphCanvas } from "@/features/brain/components/graph-canvas";
import { findHubId, getLinkedIds } from "@/features/brain/utils/graph";
import { getLabelY, getNodeRadius, pickLabelledIds } from "@/features/brain/utils/graph-labels";
import { SKILL_FOLDER } from "@/features/brain/utils/note";
import { findLinkedPairs, fitToView, makeGraphLayout, type LinkedPair } from "@/features/brain/utils/graph-layout";
import styles from "./brain-graph.module.css";
import type { BrainGraph, GraphNode, PlacedNode } from "@/features/brain/types";
import type { Point } from "@/types/shared";

// brain-graph.module.css 에 적은 data-color 규칙의 수와 같아야 한다
const COLOR_COUNT: number = 8;
const SMALLEST_HIT_RADIUS: number = 18;

export function BrainGraphView({ graph, onOpen }: { graph: BrainGraph; onOpen: (path: string) => void }): JSX.Element {
  const [activeId, setActiveId] = useState<string>("");
  const hasActive: boolean = activeId !== "";
  const nodes: PlacedNode[] = useMemo((): PlacedNode[] => placeNodes(graph), [graph]);

  const hubId: string = findHubId(graph.nodes);
  const folders: string[] = getFolders(graph.nodes);
  const activeIds: Set<string> = getLinkedIds(graph.edges, activeId);
  const labelledIds: Set<string> = hasActive ? activeIds : pickLabelledIds(nodes, hubId);

  return (
    <GraphCanvas
      label={`노트 그래프 — 노트 ${graph.nodes.length}개, 링크 ${graph.edges.length}개`}
      legend={<Legend folders={folders} hasGhosts={graph.nodes.some((node: GraphNode): boolean => node.isGhost)} />}
    >
      {findLinkedPairs(nodes, graph.edges).map(
        ({ source, target }: LinkedPair<PlacedNode>): JSX.Element => (
          <GraphLine key={`${source.id}\n${target.id}`} source={source} target={target} activeId={activeId} />
        ),
      )}
      {nodes.map(
        (node: PlacedNode): JSX.Element => (
          <GraphDot
            key={node.id}
            node={node}
            color={getFolderColor(folders, node.folder)}
            isHub={node.id === hubId}
            isDimmed={hasActive && !activeIds.has(node.id)}
            hasLabel={labelledIds.has(node.id)}
            onActiveChange={setActiveId}
            onOpen={onOpen}
          />
        ),
      )}
    </GraphCanvas>
  );
}

function placeNodes(graph: BrainGraph): PlacedNode[] {
  const ids: string[] = graph.nodes.map((node: GraphNode): string => node.id);
  const points: Point[] = fitToView(makeGraphLayout(ids, graph.edges));
  return graph.nodes.map((node: GraphNode, index: number): PlacedNode => ({ ...node, ...points[index] }));
}

function GraphLine({ source, target, activeId }: { source: PlacedNode; target: PlacedNode; activeId: string }): JSX.Element {
  const isActive: boolean = source.id === activeId || target.id === activeId;
  const isDimmed: boolean = activeId !== "" && !isActive;
  return <line className={styles.edge} data-active={isActive} data-dimmed={isDimmed} x1={source.x} y1={source.y} x2={target.x} y2={target.y} />;
}

interface GraphDotProps {
  node: PlacedNode;
  color: string;
  isHub: boolean;
  isDimmed: boolean;
  hasLabel: boolean;
  onActiveChange: (id: string) => void;
  onOpen: (path: string) => void;
}

function GraphDot({ node, color, isHub, isDimmed, hasLabel, onActiveChange, onOpen }: GraphDotProps): JSX.Element {
  const radius: number = getNodeRadius(node);
  const linkProps: SVGProps<SVGGElement> = {
    tabIndex: 0,
    role: "link",
    "aria-label": `${node.name} ${getKindName(node.folder)} 열기, 링크 ${node.linkCount}개`,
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
      data-dimmed={isDimmed}
      data-hub={isHub}
      {...(node.isGhost ? {} : linkProps)}
      onMouseEnter={(): void => onActiveChange(node.id)}
      onMouseLeave={(): void => onActiveChange("")}
      onFocus={(): void => onActiveChange(node.id)}
      onBlur={(): void => onActiveChange("")}
    >
      <title>{node.isGhost ? `${node.name} (아직 없는 노트)` : `${node.name} · ${node.id}`}</title>
      <circle className={styles.hit} cx={node.x} cy={node.y} r={Math.max(radius, SMALLEST_HIT_RADIUS)} />
      <circle className={styles.dot} data-color={color} data-ghost={node.isGhost} cx={node.x} cy={node.y} r={radius} />
      {hasLabel ? (
        <text className={styles.label} x={node.x} y={getLabelY(node)}>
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
            <FolderName folder={folder} />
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

function FolderName({ folder }: { folder: string }): JSX.Element {
  if (folder === "") {
    return <span>{BRAIN_FOLDER}/ 바로 아래</span>;
  }
  if (folder === SKILL_FOLDER) {
    return <span>{SKILL_FOLDER}</span>;
  }
  return <span className="data">{folder}/</span>;
}

function getKindName(folder: string): string {
  return folder === SKILL_FOLDER ? "스킬" : "노트";
}

function getFolders(nodes: readonly GraphNode[]): string[] {
  const notes: GraphNode[] = nodes.filter((node: GraphNode): boolean => !node.isGhost);
  return [...new Set(notes.map((note: GraphNode): string => note.folder))].sort();
}

function getFolderColor(folders: readonly string[], folder: string): string {
  if (folder === SKILL_FOLDER) {
    return "skill";
  }
  return folder === "" ? "root" : String(folders.indexOf(folder) % COLOR_COUNT);
}
