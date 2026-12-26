/** 테스터가 PR 에 남긴 결과 보고 하나입니다. 첫 줄(headline)이 판정이 든 제목이에요. */
export interface TestReport {
  readonly id: number;
  readonly htmlUrl: string;
  readonly createdAt: string;
  readonly headline: string;
  // 첫 줄을 뺀 본문. 없으면 빈 글
  readonly rest: string;
}
