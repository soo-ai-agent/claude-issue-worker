export interface TestResult {
  run: number | null;
  pr: number;
  verdict: string;
  exitCode: number;
  command: string;
  at: string;
  captures: string[];
}
