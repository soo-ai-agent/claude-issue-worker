// 이름과 뜻을 바꾸면 claude-eval 브랜치에 쌓인 옛 결과와 대시보드(status/src/features/eval)가 깨진다
export interface Summary extends Scores {
  problems: string[];
}

export interface Scores extends Baseline {
  skill: string;
  sha: string;
  pr: number | null;
  at: string;
  margin: number;
  costUsd: number;
  partial: boolean;
  gatePassRate: number | null;
  allGatesPass: number | null;
  judgeRepro: number | null;
  latencyP50: number | null;
  cases: CaseSummary[];
}

// 옛 결과에도 모두 있는 필드만 적는다
export interface Baseline {
  model: string;
  judgeModel: string;
  runs: number;
  overall: number;
  criteria: Record<string, number>;
  cases: CaseScore[];
}

export interface CaseScore {
  name: string;
  score: number;
}

export interface CaseSummary extends CaseScore {
  description: string;
  tags: string[];
  prompt: string;
  criteria: Record<string, number>;
  allPassed: boolean;
  graders: GraderSummary[];
  output: string;
  failures: Failure[];
}

export interface GraderSummary {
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

export interface Failure {
  run: number;
  grader: string;
  explanation: string;
  output: string;
  rubric: string;
}
