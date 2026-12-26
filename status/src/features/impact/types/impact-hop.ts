/** 바뀐 파일에서 몇 단계 떨어진 파일이 몇 개인지입니다. total 은 그 단계까지의 누적이에요. */
export interface ImpactHop {
  readonly hop: number;
  readonly files: number;
  readonly tests: number;
  readonly total: number;
}
