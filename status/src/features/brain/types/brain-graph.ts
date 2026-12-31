import type { GraphNode } from "@/features/brain/types/graph-node";
import type { GraphEdge } from "@/types/graph-edge";

export interface BrainGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  backlinks: Map<string, string[]>;
}
