import type { EvalPoint } from "@/features/eval/types";

// 예전 엔진은 같은 커밋을 다시 돌릴 때마다 줄을 더 붙였고 마지막 줄이 맞는 결과다
export function removeRepeatedCommits(history: EvalPoint[]): EvalPoint[] {
  return history.filter((point, index) => {
    const lastIndex = history.findLastIndex((found) => found.sha === point.sha);
    return index === lastIndex;
  });
}

export function findPreviousPoint(history: EvalPoint[]): EvalPoint | undefined {
  const latest = history.at(-1);
  return history.findLast((point) => point.sha !== latest?.sha && !point.partial);
}

export function makeTrendPoints(history: EvalPoint[], now: EvalPoint): EvalPoint[] {
  const isInHistory = history.some((point) => point.sha === now.sha && point.at === now.at);
  return isInHistory ? history : [...history, now];
}

// 엔진의 eval/compare.js 와 규칙이 다르면 화면과 PR 의 판정이 어긋난다
export function isSameCondition(now: EvalPoint, before: EvalPoint): boolean {
  return (
    now.model === before.model && now.judgeModel === before.judgeModel && now.runs === before.runs
  );
}
