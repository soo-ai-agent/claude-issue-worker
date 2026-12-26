export interface GraphNode {
  // 노트는 경로, 없는 노트(유령)는 "ghost:" 뒤에 이름
  readonly id: string;
  readonly name: string;
  readonly folder: string;
  readonly degree: number;
  readonly isGhost: boolean;
}
