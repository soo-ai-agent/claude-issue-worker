export interface GraphNode {
  readonly id: string;
  readonly name: string;
  readonly folder: string;
  readonly linkCount: number;
  readonly isGhost: boolean;
}
