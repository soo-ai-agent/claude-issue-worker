import type { EvalPoint } from "@/features/eval/types/eval-point";
import type { EvalSource } from "@/features/eval/types/eval-source";
import { EvalSourceKind } from "@/features/eval/types/eval-source-kind";
import type { SourceOption } from "@/features/eval/types/source-option";
import { previousPointOf } from "@/features/eval/utils/compare";
import { sourceParamOf } from "@/features/eval/utils/source";
import { dayText } from "@/utils/time";

/** 기본 브랜치의 마지막 결과입니다. */
export const LATEST_SOURCE: EvalSource = { kind: EvalSourceKind.LATEST };

/** 기준을 「견주지 않음」으로 고른 것을 주소에 적는 값입니다. */
export const NO_BASELINE: string = "none";

/** 후보가 기본 브랜치 최신이면 그 앞의 막음이 아닌 기록과, PR 이면 기본 브랜치 최신과 견줍니다. 견줄 것이 없으면 null 이에요. */
export function defaultBaselineOf(candidate: EvalSource, history: readonly EvalPoint[]): EvalSource | null {
  if (candidate.kind !== EvalSourceKind.LATEST) {
    return LATEST_SOURCE;
  }
  const previous: EvalPoint | undefined = previousPointOf(history);
  return previous === undefined ? null : { kind: EvalSourceKind.COMMIT, sha: previous.sha };
}

/** 고른 기준을 주소에 적는 값으로 바꿉니다. */
export function baselineParamOf(source: EvalSource | null): string {
  return source === null ? NO_BASELINE : sourceParamOf(source);
}

/** 후보로 고를 수 있는 보기입니다: 기본 브랜치 최신과 결과가 남은 PR. */
export function candidateOptionsOf(pulls: readonly number[]): SourceOption[] {
  return [
    { value: sourceParamOf(LATEST_SOURCE), label: "기본 브랜치 최신" },
    ...pulls.map((number: number): SourceOption => ({ value: `pr-${number}`, label: `PR #${number}` })),
  ];
}

/** 기준으로 고를 수 있는 보기입니다: 견주지 않음, 기본 브랜치 최신, 기록의 커밋(최근 것부터). */
export function baselineOptionsOf(history: readonly EvalPoint[]): SourceOption[] {
  return [
    { value: NO_BASELINE, label: "견주지 않음" },
    { value: sourceParamOf(LATEST_SOURCE), label: "기본 브랜치 최신" },
    ...history.toReversed().map((point: EvalPoint): SourceOption => ({ value: point.sha, label: `${point.sha.slice(0, 7)} · ${dayText(point.at)}` })),
  ];
}
