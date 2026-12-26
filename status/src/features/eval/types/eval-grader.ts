/** 사례 하나에서 채점기 하나의 결과입니다. 회차가 여럿이면 passRate 가 0 과 1 사이입니다. */
export interface EvalGrader {
  readonly name: string;
  // regex, llm 처럼 claude plugin eval 의 채점기 종류
  readonly type: string;
  readonly criterion: string;
  readonly passRate: number;
  readonly runs: number;
  // 채점 모델이 판정한 회차와 그중 세 표가 같았던 회차
  readonly judged: number;
  readonly unanimous: number;
  readonly explanation: string;
  readonly rubric: string;
}
