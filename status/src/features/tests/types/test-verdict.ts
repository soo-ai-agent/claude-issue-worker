/** 테스터의 판정입니다. 엔진의 final_verdict 와 같은 낱말이에요. */
export enum TestVerdict {
  PASSED = "PASSED",
  FAILED = "FAILED",
  BLOCKED = "BLOCKED",
  // 판정 없이 끝났거나 아직 결과 코멘트가 없다
  NONE = "NONE",
}
