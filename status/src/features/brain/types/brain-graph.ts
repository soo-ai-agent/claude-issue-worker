import type { GraphEdge } from "@/types/graph-edge";
import type { GraphNode } from "@/features/brain/types/graph-node";

export interface BrainGraph {
  readonly nodes: readonly GraphNode[];
  readonly edges: readonly GraphEdge[];
  readonly backlinks: ReadonlyMap<string, readonly string[]>;
}
