import type { EvalPoint } from "@/features/eval/types/eval-point";

/** 회차의 실행 조건(모델, 채점 모델, 반복 횟수)입니다. */
export function conditionTextOf(point: Pick<EvalPoint, "model" | "judgeModel" | "runs">): string {
  return `${point.model} · 채점 ${point.judgeModel} · ${point.runs}회`;
}

/** 모든 회차의 조건이 같으면 그 조건, 다르면 null 입니다. 같으면 줄마다 되풀이하지 않고 표 위에 한 번만 적어요. */
export function sameConditionOf(history: readonly EvalPoint[]): string | null {
  const conditions: Set<string> = new Set(history.map(conditionTextOf));
  return conditions.size === 1 ? [...conditions][0] : null;
}

/** 바뀐 만큼의 부호(-1, 0, 1)입니다. 색과 +/- 글자로 함께 알려요. */
export function changeSignOf(now: number | null, before: number | null): number {
  if (now === null || before === null) {
    return 0;
  }
  return Math.sign(Math.round((now - before) * 100));
}

/** 최근 회차가 먼저 오게 뒤집습니다. */
export function newestFirstOf(history: readonly EvalPoint[]): EvalPoint[] {
  return history.toReversed();
}
