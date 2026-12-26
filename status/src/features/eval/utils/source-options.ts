import type { EvalPoint } from "@/features/eval/types/eval-point";
import type { EvalSource } from "@/features/eval/types/eval-source";
import { EvalSourceKind } from "@/features/eval/types/eval-source-kind";
import type { SourceOption } from "@/features/eval/types/source-option";
import { previousPointOf } from "@/features/eval/utils/compare";
import { sourceParamOf } from "@/features/eval/utils/source";
import { dayText } from "@/utils/time";

export const LATEST_SOURCE: EvalSource = { kind: EvalSourceKind.LATEST };

export const NO_BASELINE: string = "none";

export function defaultBaselineOf(candidate: EvalSource, history: readonly EvalPoint[]): EvalSource | null {
  if (candidate.kind !== EvalSourceKind.LATEST) {
    return LATEST_SOURCE;
  }
  const previous: EvalPoint | undefined = previousPointOf(history);
  return previous === undefined ? null : { kind: EvalSourceKind.COMMIT, sha: previous.sha };
}

export function baselineParamOf(source: EvalSource | null): string {
  return source === null ? NO_BASELINE : sourceParamOf(source);
}

export function candidateOptionsOf(pulls: readonly number[]): SourceOption[] {
  return [
    { value: sourceParamOf(LATEST_SOURCE), label: "기본 브랜치 최신" },
    ...pulls.map((number: number): SourceOption => ({ value: `pr-${number}`, label: `PR #${number}` })),
  ];
}

export function baselineOptionsOf(history: readonly EvalPoint[]): SourceOption[] {
  return [
    { value: NO_BASELINE, label: "견주지 않음" },
    { value: sourceParamOf(LATEST_SOURCE), label: "기본 브랜치 최신" },
    ...history.toReversed().map((point: EvalPoint): SourceOption => ({ value: point.sha, label: `${point.sha.slice(0, 7)} · ${dayText(point.at)}` })),
  ];
}
