/** 그래프의 점 하나입니다. hop 0 은 출발 파일이에요. */
export interface RingDot {
  readonly path: string;
  readonly hop: number;
  readonly test: boolean;
  readonly x: number;
  readonly y: number;
}
