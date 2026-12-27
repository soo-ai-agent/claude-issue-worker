import type { SVGAttributes } from "react";

import type { BrainGraphLayout } from "@/features/brain/hooks/use-brain-graph";
import type { GraphNode } from "@/features/brain/types/graph-node";
import { getFolderColor, getLabelY, getNodeRadius } from "@/features/brain/utils/graph-view";
import type { Point } from "@/types/point";
import styles from "./brain-graph.module.css";

const SMALLEST_HIT_RADIUS = 18;

interface BrainGraphNodeProps {
  node: GraphNode;
  point: Point;
  layout: BrainGraphLayout;
  activeIds: Set<string> | null;
  onActiveChange: (id: string | null) => void;
  onOpen: (path: string) => void;
}

function makeLinkProps(
  node: GraphNode,
  onOpen: (path: string) => void,
): SVGAttributes<SVGGElement> {
  if (node.isGhost) {
    return {};
  }
  return {
    tabIndex: 0,
    role: "link",
    "aria-label": `${node.name} 노트 열기, 링크 ${node.linkCount}개`,
    onClick: () => onOpen(node.id),
    onKeyDown: (event) => {
      if (event.key === "Enter") {
        onOpen(node.id);
      }
    },
  };
}

export function BrainGraphNode({
  node,
  point,
  layout,
  activeIds,
  onActiveChange,
  onOpen,
}: BrainGraphNodeProps) {
  const radius = getNodeRadius(node);
  const isDimmed = activeIds !== null && !activeIds.has(node.id);
  const labelledIds = activeIds ?? layout.labelledIds;
  return (
    <g
      className={styles.node}
      data-dimmed={isDimmed ? "true" : undefined}
      data-hub={node.id === layout.hubId ? "true" : undefined}
      {...makeLinkProps(node, onOpen)}
      onMouseEnter={() => onActiveChange(node.id)}
      onMouseLeave={() => onActiveChange(null)}
      onFocus={() => onActiveChange(node.id)}
      onBlur={() => onActiveChange(null)}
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
        data-color={node.isGhost ? undefined : getFolderColor(layout.folders, node.folder)}
        data-ghost={node.isGhost ? "true" : undefined}
        cx={point.x}
        cy={point.y}
        r={radius}
      />
      {labelledIds.has(node.id) && (
        <text className={styles.label} x={point.x} y={getLabelY(node, point)}>
          {node.name}
        </text>
      )}
    </g>
  );
}
