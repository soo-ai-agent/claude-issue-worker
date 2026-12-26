/** 테스트 목록 위에 「하는 일」에 대해 알릴 것입니다. 적혀 있으면 테스트마다 보이므로 알리지 않아요. */
export enum StepsNote {
  // 보고를 읽는 중이다
  PENDING = "PENDING",
  // 읽지 못한 보고가 있다. 「적힌 적이 없다」와 다르다
  FAILED = "FAILED",
  // 아직 적힌 것이 없다
  NONE_WRITTEN = "NONE_WRITTEN",
  NOTHING = "NOTHING",
}
