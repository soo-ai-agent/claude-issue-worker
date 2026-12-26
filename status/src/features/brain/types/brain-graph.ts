import type { GraphEdge } from "@/types/graph-edge";
import type { GraphNode } from "@/features/brain/types/graph-node";

export interface BrainGraph {
  readonly nodes: readonly GraphNode[];
  readonly edges: readonly GraphEdge[];
  // 노트 경로 → 그 노트를 링크한 노트 경로들
  readonly backlinks: ReadonlyMap<string, readonly string[]>;
}
