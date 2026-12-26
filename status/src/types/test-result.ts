export interface TestResult {
  readonly run: number | null;
  readonly pr: number;
  readonly verdict: string;
  readonly exitCode: number;
  readonly command: string;
  readonly at: string;
  readonly captures: readonly string[];
}
