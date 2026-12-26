import type { EvalPoint } from "@/features/eval/types/eval-point";
import type { EvalSource } from "@/features/eval/types/eval-source";
import { EvalSourceKind } from "@/features/eval/types/eval-source-kind";
import type { SourceOption } from "@/features/eval/types/source-option";
import { findPreviousPoint } from "@/features/eval/utils/compare";
import { getSourceParam } from "@/features/eval/utils/source";
import { getDayText } from "@/utils/time";

export const LATEST_SOURCE: EvalSource = { kind: EvalSourceKind.LATEST };

export const NO_BASELINE: string = "none";

export function findDefaultBaseline(candidate: EvalSource, history: readonly EvalPoint[]): EvalSource | null {
  if (candidate.kind !== EvalSourceKind.LATEST) {
    return LATEST_SOURCE;
  }
  const previous: EvalPoint | undefined = findPreviousPoint(history);
  return previous === undefined ? null : { kind: EvalSourceKind.COMMIT, sha: previous.sha };
}

export function getBaselineParam(source: EvalSource | null): string {
  return source === null ? NO_BASELINE : getSourceParam(source);
}

export function makeCandidateOptions(pulls: readonly number[]): SourceOption[] {
  return [
    { value: getSourceParam(LATEST_SOURCE), label: "기본 브랜치 최신" },
    ...pulls.map((number: number): SourceOption => ({ value: `pr-${number}`, label: `PR #${number}` })),
  ];
}

export function makeBaselineOptions(history: readonly EvalPoint[]): SourceOption[] {
  return [
    { value: NO_BASELINE, label: "견주지 않음" },
    { value: getSourceParam(LATEST_SOURCE), label: "기본 브랜치 최신" },
    ...history.toReversed().map((point: EvalPoint): SourceOption => ({ value: point.sha, label: `${point.sha.slice(0, 7)} · ${getDayText(point.at)}` })),
  ];
}
