export interface EvalGrader {
  name: string;
  type: string;
  criterion: string;
  passRate: number;
  runs: number;
  judged: number;
  unanimous: number;
  explanation: string;
  rubric: string;
}
