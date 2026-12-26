export interface UnmatchedStep {
  readonly name: string;
  readonly pr: number;
  readonly steps: readonly string[];
}
