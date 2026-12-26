/** 그래프에서 두 점을 잇는 선입니다. source 와 target 은 점의 id 예요. */
export interface GraphEdge {
  readonly source: string;
  readonly target: string;
}
