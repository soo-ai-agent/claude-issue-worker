import type { EvalPoint } from "@/features/eval/types";

// 예전 엔진은 같은 커밋을 다시 돌릴 때마다 줄을 더 붙였고 마지막 줄이 맞는 결과다
export function removeRepeatedCommits(history: readonly EvalPoint[]): EvalPoint[] {
  return history.filter((point: EvalPoint, index: number): boolean => {
    const lastIndex: number = history.findLastIndex((found: EvalPoint): boolean => found.sha === point.sha);
    return index === lastIndex;
  });
}

export function findPreviousPoint(history: readonly EvalPoint[]): EvalPoint | undefined {
  const latest: EvalPoint | undefined = history.at(-1);
  return history.findLast((point: EvalPoint): boolean => point.sha !== latest?.sha && !point.partial);
}

export function makeTrendPoints(history: EvalPoint[], candidate: EvalPoint): EvalPoint[] {
  const isInHistory: boolean = history.some((point: EvalPoint): boolean => point.sha === candidate.sha && point.at === candidate.at);
  return isInHistory ? history : [...history, candidate];
}

// 엔진(eval/compare/report.js)과 규칙이 다르면 PR 에서 견주지 않은 결과를 화면만 견준다
export function isSameCondition(candidate: EvalPoint, baseline: EvalPoint): boolean {
  return candidate.model === baseline.model && candidate.judgeModel === baseline.judgeModel && candidate.runs === baseline.runs;
}
