import type { EvalPoint } from "@/features/eval/types/eval-point";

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

// 엔진의 eval/compare.js 와 규칙이 다르면 화면과 PR 의 판정이 어긋난다
export function isSameCondition(candidate: EvalPoint, baseline: EvalPoint): boolean {
  return candidate.model === baseline.model && candidate.judgeModel === baseline.judgeModel && candidate.runs === baseline.runs;
}
