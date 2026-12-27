export interface EvalFailure {
  run: number;
  grader: string;
  explanation: string;
  rubric: string;
  output: string;
}
