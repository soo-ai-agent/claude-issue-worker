export interface GraphNode {
  readonly id: string;
  readonly name: string;
  readonly folder: string;
  readonly degree: number;
  readonly isGhost: boolean;
}
