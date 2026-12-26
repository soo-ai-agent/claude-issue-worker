/** 기준 결과와 견준 칸 하나의 변화입니다. */
export enum CellChange {
  REGRESSED = "regressed",
  IMPROVED = "improved",
  SAME = "same",
  // 기준 결과에 없던 칸
  NEW = "new",
}
