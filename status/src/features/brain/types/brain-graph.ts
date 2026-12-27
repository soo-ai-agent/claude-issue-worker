import type { GraphEdge } from "@/types/graph-edge";
import type { GraphNode } from "@/features/brain/types/graph-node";

export interface BrainGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  backlinks: Map<string, string[]>;
}
