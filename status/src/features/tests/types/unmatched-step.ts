/** 어느 테스트와도 이름이 맞지 않은 보고 줄입니다. 「하는 일」은 단계마다 나눠 둬요. */
export interface UnmatchedStep {
  readonly name: string;
  readonly pr: number;
  readonly steps: readonly string[];
}
