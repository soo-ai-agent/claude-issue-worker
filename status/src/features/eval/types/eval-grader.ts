export interface EvalGrader {
  readonly name: string;
  readonly type: string;
  readonly criterion: string;
  readonly passRate: number;
  readonly runs: number;
  readonly judged: number;
  readonly unanimous: number;
  readonly explanation: string;
  readonly rubric: string;
}
