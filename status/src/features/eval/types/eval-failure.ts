export interface EvalFailure {
  readonly run: number;
  readonly grader: string;
  readonly explanation: string;
  readonly rubric: string;
  readonly output: string;
}
