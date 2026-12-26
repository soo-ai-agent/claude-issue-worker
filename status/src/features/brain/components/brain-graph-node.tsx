import type { JSX, KeyboardEvent, SVGAttributes } from "react";

import type { BrainGraphLayout } from "@/features/brain/hooks/use-brain-graph";
import type { GraphNode } from "@/features/brain/types/graph-node";
import { getFolderColor, getLabelY, getNodeRadius } from "@/features/brain/utils/graph-view";
import type { Point } from "@/types/point";
import styles from "./brain-graph.module.css";

const SMALLEST_HIT_RADIUS: number = 18;

interface BrainGraphNodeProps {
  readonly node: GraphNode;
  readonly point: Point;
  readonly layout: BrainGraphLayout;
  readonly activeIds: ReadonlySet<string> | null;
  readonly onActiveChange: (id: string | null) => void;
  readonly onOpen: (path: string) => void;
}

function makeLinkProps(node: GraphNode, onOpen: (path: string) => void): SVGAttributes<SVGGElement> {
  if (node.isGhost) {
    return {};
  }
  return {
    tabIndex: 0,
    role: "link",
    "aria-label": `${node.name} 노트 열기, 링크 ${node.linkCount}개`,
    onClick: (): void => onOpen(node.id),
    onKeyDown: (event: KeyboardEvent<SVGGElement>): void => {
      if (event.key === "Enter") {
        onOpen(node.id);
      }
    },
  };
}

export function BrainGraphNode({node, point, layout, activeIds, onActiveChange, onOpen}: BrainGraphNodeProps): JSX.Element {
  const radius: number = getNodeRadius(node);
  const isDimmed: boolean = activeIds !== null && !activeIds.has(node.id);
  const labelledIds: ReadonlySet<string> = activeIds ?? layout.labelledIds;
  return (
    <g
      className={styles.node}
      data-dimmed={isDimmed ? "true" : undefined}
      data-hub={node.id === layout.hubId ? "true" : undefined}
      {...makeLinkProps(node, onOpen)}
      onMouseEnter={(): void => onActiveChange(node.id)}
      onMouseLeave={(): void => onActiveChange(null)}
      onFocus={(): void => onActiveChange(node.id)}
      onBlur={(): void => onActiveChange(null)}
    >
      <title>{node.isGhost ? `${node.name} (아직 없는 노트)` : `${node.name} · ${node.id}`}</title>
      <circle className={styles.hit} cx={point.x} cy={point.y} r={Math.max(radius, SMALLEST_HIT_RADIUS)} />
      <circle
        className={styles.dot}
        data-color={node.isGhost ? undefined : getFolderColor(layout.folders, node.folder)}
        data-ghost={node.isGhost ? "true" : undefined}
        cx={point.x}
        cy={point.y}
        r={radius}
      />
      {labelledIds.has(node.id)
        ? <text className={styles.label} x={point.x} y={getLabelY(node, point)}>{node.name}</text>
        : <></>}
    </g>
  );
}
