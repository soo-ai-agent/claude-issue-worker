import type { EvalPoint } from "@/features/eval/types/eval-point";

export function conditionTextOf(point: Pick<EvalPoint, "model" | "judgeModel" | "runs">): string {
  return `${point.model} · 채점 ${point.judgeModel} · ${point.runs}회`;
}

export function sameConditionOf(history: readonly EvalPoint[]): string | null {
  const conditions: Set<string> = new Set(history.map(conditionTextOf));
  return conditions.size === 1 ? [...conditions][0] : null;
}

export function changeSignOf(now: number | null, before: number | null): number {
  if (now === null || before === null) {
    return 0;
  }
  return Math.sign(Math.round((now - before) * 100));
}

export function newestFirstOf(history: readonly EvalPoint[]): EvalPoint[] {
  return history.toReversed();
}
