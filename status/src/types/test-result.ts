/** 테스터가 PR 마다 기록 브랜치의 tests/pr-번호/result.json 에 덮어 올리는 마지막 결과입니다. */
export interface TestResult {
  readonly run: number | null;
  readonly pr: number;
  readonly verdict: string;
  readonly exitCode: number;
  readonly command: string;
  readonly at: string;
  // captures/ 아래의 상대 경로
  readonly captures: readonly string[];
}
