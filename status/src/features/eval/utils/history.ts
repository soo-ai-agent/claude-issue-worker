import type { EvalPoint } from "@/features/eval/types";

// 예전 엔진은 같은 커밋을 다시 돌릴 때마다 줄을 더 붙였고 마지막 줄이 맞는 결과다
export function removeRepeatedCommits(history: readonly EvalPoint[]): EvalPoint[] {
  return history.filter((point: EvalPoint, index: number): boolean => {
    const lastIndex: number = history.findLastIndex((found: EvalPoint): boolean => found.sha === point.sha);
    return index === lastIndex;
  });
}

export function findPreviousPoint(history: readonly EvalPoint[]): EvalPoint | undefined {
  return history.slice(0, -1).findLast((point: EvalPoint): boolean => !point.isPartial);
}

export function makeTrendPoints(history: EvalPoint[], candidate: EvalPoint): EvalPoint[] {
  const isInHistory: boolean = history.some((point: EvalPoint): boolean => point.sha === candidate.sha && point.at === candidate.at);
  return isInHistory ? history : [...history, candidate];
}
